/**
 * Shared helpers for temporary Vitas demo / mock data.
 * All mock rows are tagged in metadata (or dataset id prefix) for one-command cleanup.
 */

import { createClient } from '@supabase/supabase-js';
import { existsSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

export const MOCK_BATCH = 'vitas-mock-v1';
export const MOCK_KB_DATASET_ID = 'mock-kb-vitas-faq-v1';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function mockMeta(extra = {}) {
  return {
    mock: true,
    mockBatch: MOCK_BATCH,
    seededAt: new Date().toISOString(),
    ...extra,
  };
}

export function loadEnvFile() {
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

export function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
  return value;
}

export function createSupabaseClient() {
  loadEnvFile();
  const supabaseUrl = requireEnv('SUPABASE_URL');
  const serviceRole =
    process.env.SUPABASE_SERVICE_ROLE?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRole) {
    console.error('Missing SUPABASE_SERVICE_ROLE or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  return createClient(supabaseUrl, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function resolveCompanyId(supabase) {
  const fromEnv =
    process.env.VITAS_COMPANY_ID?.trim() || process.env.COMPANY_ID?.trim();
  if (fromEnv) return fromEnv;

  const { data, error } = await supabase
    .from('companies')
    .select('id, name')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Failed to resolve company: ${error.message}`);
  if (!data?.id) {
    throw new Error('No company found. Run pnpm seed:admin first.');
  }

  console.warn(`VITAS_COMPANY_ID not set — using company "${data.name}" (${data.id})`);
  return data.id;
}

export function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}
