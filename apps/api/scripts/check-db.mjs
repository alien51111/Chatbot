/**
 * Verify core Supabase tables exist. Run from apps/api: pnpm db:check
 */
import { createClient } from '@supabase/supabase-js';
import { existsSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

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
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

const REQUIRED_FOR_QUALIFICATIONS = ['leads', 'lead_flow_answers'];
const REQUIRED_FOR_INBOX = ['conversations', 'messages', 'profiles'];
const OPTIONAL_MULTITENANT = ['companies', 'company_members'];

async function tableExists(client, table) {
  const { error } = await client.from(table).select('*').limit(1);
  if (!error) return true;
  if (error.code === 'PGRST205') return false;
  console.warn(`  ${table}: check failed (${error.message})`);
  return false;
}

async function main() {
  loadEnvFile();
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in apps/api/.env');
    process.exit(1);
  }

  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const groups = [
    ['Qualifications', REQUIRED_FOR_QUALIFICATIONS],
    ['Customer Support inbox', REQUIRED_FOR_INBOX],
    ['Multi-tenant (optional)', OPTIONAL_MULTITENANT],
  ];

  let missing = [];

  for (const [label, tables] of groups) {
    console.log(`\n${label}:`);
    for (const table of tables) {
      const ok = await tableExists(client, table);
      console.log(`  ${ok ? '✓' : '✗'} ${table}`);
      if (!ok) missing.push(table);
    }
  }

  if (missing.length === 0) {
    console.log('\nAll required tables are present.');
    return;
  }

  const ref = url.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1];
  const sqlUrl = ref
    ? `https://supabase.com/dashboard/project/${ref}/sql/new`
    : 'https://supabase.com/dashboard (SQL Editor)';

  console.log('\nMissing tables:', missing.join(', '));
  console.log('\nApply schema in the Supabase SQL editor (in order):');
  console.log('  1. apps/api/schema.sql');
  console.log('  2. apps/api/schema-multitenant.sql');
  console.log('  3. apps/api/schema-flows.sql');
  console.log(`\nOpen: ${sqlUrl}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
