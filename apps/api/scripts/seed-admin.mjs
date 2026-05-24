/**
 * Seed the initial admin user from environment variables.
 *
 * Usage (from apps/api):
 *   pnpm seed:admin
 *
 * Required in apps/api/.env:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE (or SUPABASE_SERVICE_ROLE_KEY)
 *   ADMIN_EMAIL
 *   ADMIN_PASSWORD
 *
 * Optional:
 *   ADMIN_NAME (default: "Admin User")
 */

import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcrypt';
import { existsSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BCRYPT_ROUNDS = 12;

function loadEnvFile() {
  const envPath = resolve(__dirname, '../.env');
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
  return value;
}

async function main() {
  loadEnvFile();

  const supabaseUrl = requireEnv('SUPABASE_URL');
  const serviceRole =
    process.env.SUPABASE_SERVICE_ROLE?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRole) {
    console.error('Missing SUPABASE_SERVICE_ROLE or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  const email = requireEnv('ADMIN_EMAIL').toLowerCase();
  const password = requireEnv('ADMIN_PASSWORD');
  const name = process.env.ADMIN_NAME?.trim() || 'Admin User';

  if (password.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const supabase = createClient(supabaseUrl, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existing, error: lookupError } = await supabase
    .from('users')
    .select('id, email')
    .eq('email', email)
    .maybeSingle();

  if (lookupError) {
    console.error('Failed to look up user:', lookupError.message);
    process.exit(1);
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from('users')
      .update({
        name,
        password_hash: passwordHash,
        role: 'admin',
        status: 'active',
      })
      .eq('id', existing.id);

    if (updateError) {
      console.error('Failed to update admin user:', updateError.message);
      process.exit(1);
    }

    console.log(`Updated admin user: ${email}`);
    return;
  }

  const { error: insertError } = await supabase.from('users').insert({
    name,
    email,
    password_hash: passwordHash,
    role: 'admin',
    status: 'active',
  });

  if (insertError) {
    console.error('Failed to create admin user:', insertError.message);
    process.exit(1);
  }

  console.log(`Created admin user: ${email}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
