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
 *   ADMIN_COMPANY_NAME (default: "Vitas Iraq")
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

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function ensureCompany(supabase, companyName) {
  const slug = slugify(companyName) || 'vitas-iraq';

  const { data: existing, error: lookupError } = await supabase
    .from('companies')
    .select('id, name, slug')
    .eq('slug', slug)
    .maybeSingle();

  if (lookupError && lookupError.code !== 'PGRST205' && lookupError.code !== '42P01') {
    throw new Error(`Failed to look up company: ${lookupError.message}`);
  }

  if (existing) {
    return existing;
  }

  const { data: created, error: createError } = await supabase
    .from('companies')
    .insert({ name: companyName, slug })
    .select('id, name, slug')
    .single();

  if (createError || !created) {
    throw new Error(`Failed to create company: ${createError?.message ?? 'unknown error'}`);
  }

  return created;
}

async function ensureProfile(supabase, user, companyId) {
  const { data: existing, error: lookupError } = await supabase
    .from('profiles')
    .select('id, company_id')
    .eq('id', user.id)
    .maybeSingle();

  if (lookupError && lookupError.code !== 'PGRST205' && lookupError.code !== '42P01') {
    throw new Error(`Failed to look up profile: ${lookupError.message}`);
  }

  const payload = {
    id: user.id,
    email: user.email,
    full_name: user.name,
    role: user.role,
    is_active: true,
    company_id: companyId,
  };

  if (existing) {
    const { error: updateError } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', user.id);

    if (updateError) {
      throw new Error(`Failed to update profile: ${updateError.message}`);
    }
    return;
  }

  const { error: insertError } = await supabase.from('profiles').insert(payload);
  if (insertError) {
    if (insertError.message.includes('profiles_id_fkey')) {
      throw new Error(
        'Failed to create profile: profiles.id must reference users(id). ' +
          'Run apps/api/schema-profiles-fk-fix.sql in Supabase SQL Editor, then re-run pnpm seed:admin.',
      );
    }
    throw new Error(`Failed to create profile: ${insertError.message}`);
  }
}

async function ensureMembership(supabase, userId, companyId, role) {
  const { data: existing, error: lookupError } = await supabase
    .from('company_members')
    .select('id')
    .eq('company_id', companyId)
    .eq('profile_id', userId)
    .maybeSingle();

  if (lookupError && lookupError.code !== 'PGRST205' && lookupError.code !== '42P01') {
    throw new Error(`Failed to look up company membership: ${lookupError.message}`);
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from('company_members')
      .update({ role, is_active: true })
      .eq('id', existing.id);

    if (updateError) {
      throw new Error(`Failed to update company membership: ${updateError.message}`);
    }
    return;
  }

  const { error: insertError } = await supabase.from('company_members').insert({
    company_id: companyId,
    profile_id: userId,
    role,
    is_active: true,
  });

  if (insertError) {
    throw new Error(`Failed to create company membership: ${insertError.message}`);
  }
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
  const companyName = process.env.ADMIN_COMPANY_NAME?.trim() || 'Vitas Iraq';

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
    .select('id, email, name, role')
    .eq('email', email)
    .maybeSingle();

  if (lookupError) {
    console.error('Failed to look up user:', lookupError.message);
    process.exit(1);
  }

  let user = existing;

  if (existing) {
    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({
        name,
        password_hash: passwordHash,
        role: 'admin',
        status: 'active',
      })
      .eq('id', existing.id)
      .select('id, email, name, role')
      .single();

    if (updateError || !updated) {
      console.error('Failed to update admin user:', updateError?.message ?? 'unknown error');
      process.exit(1);
    }

    user = updated;
    console.log(`Updated admin user: ${email}`);
  } else {
    const { data: created, error: insertError } = await supabase
      .from('users')
      .insert({
        name,
        email,
        password_hash: passwordHash,
        role: 'admin',
        status: 'active',
      })
      .select('id, email, name, role')
      .single();

    if (insertError || !created) {
      console.error('Failed to create admin user:', insertError?.message ?? 'unknown error');
      process.exit(1);
    }

    user = created;
    console.log(`Created admin user: ${email}`);
  }

  const company = await ensureCompany(supabase, companyName);
  await ensureProfile(supabase, user, company.id);
  await ensureMembership(supabase, user.id, company.id, user.role ?? 'admin');

  console.log(`Linked admin to company "${company.name}" (${company.id})`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
