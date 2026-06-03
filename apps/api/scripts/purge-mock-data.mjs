/**
 * Delete all rows tagged with mockBatch = vitas-mock-v1.
 *
 * Usage (from apps/api):
 *   pnpm purge:mock
 */

import {
  MOCK_BATCH,
  MOCK_KB_DATASET_ID,
  createSupabaseClient,
  resolveCompanyId,
} from './mock-data.shared.mjs';

async function fetchMockConversationIds(supabase) {
  const { data, error } = await supabase
    .from('conversations')
    .select('id')
    .eq('metadata->>mockBatch', MOCK_BATCH);

  if (error) throw new Error(`Failed to list mock conversations: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

async function fetchMockLeadIds(supabase) {
  const { data, error } = await supabase
    .from('leads')
    .select('id')
    .eq('metadata->>mockBatch', MOCK_BATCH);

  if (error) throw new Error(`Failed to list mock leads: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

async function deleteByMockBatch(supabase, table, label) {
  const { error, count } = await supabase
    .from(table)
    .delete({ count: 'exact' })
    .eq('metadata->>mockBatch', MOCK_BATCH);

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.log(`  · skipped ${label} (table missing)`);
      return 0;
    }
    throw new Error(`Failed to delete mock ${label}: ${error.message}`);
  }

  return count ?? 0;
}

async function purgeKnowledgeDataset(supabase, companyId) {
  const { data: existing, error: readError } = await supabase
    .from('ai_configs')
    .select('settings')
    .eq('company_id', companyId)
    .maybeSingle();

  if (readError) {
    if (readError.code === 'PGRST205' || readError.code === '42P01') return 0;
    throw new Error(`Failed to read ai_configs: ${readError.message}`);
  }

  const settings = existing?.settings ?? {};
  const datasets = Array.isArray(settings.knowledgeDatasets) ? settings.knowledgeDatasets : [];
  const next = datasets.filter((row) => row?.id !== MOCK_KB_DATASET_ID && row?.mockBatch !== MOCK_BATCH);

  if (next.length === datasets.length) return 0;

  const { error } = await supabase
    .from('ai_configs')
    .update({ settings: { ...settings, knowledgeDatasets: next }, updated_at: new Date().toISOString() })
    .eq('company_id', companyId);

  if (error) throw new Error(`Failed to remove mock knowledge dataset: ${error.message}`);
  return datasets.length - next.length;
}

async function main() {
  const supabase = createSupabaseClient();
  const companyId = await resolveCompanyId(supabase);

  console.log(`Purging mock batch "${MOCK_BATCH}"...`);

  const conversationIds = await fetchMockConversationIds(supabase);
  const leadIds = await fetchMockLeadIds(supabase);

  if (leadIds.length > 0) {
    const { error } = await supabase.from('lead_flow_answers').delete().in('lead_id', leadIds);
    if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
      throw new Error(`Failed to delete mock lead_flow_answers: ${error.message}`);
    }
  }

  if (conversationIds.length > 0) {
    const { error: assignmentError } = await supabase
      .from('assignments')
      .delete()
      .in('conversation_id', conversationIds);
    if (assignmentError && assignmentError.code !== 'PGRST205' && assignmentError.code !== '42P01') {
      throw new Error(`Failed to delete mock assignments: ${assignmentError.message}`);
    }

    const { error: notesError } = await supabase
      .from('internal_notes')
      .delete()
      .in('conversation_id', conversationIds);
    if (notesError && notesError.code !== 'PGRST205' && notesError.code !== '42P01') {
      throw new Error(`Failed to delete mock internal notes: ${notesError.message}`);
    }
  }

  let total = 0;
  total += await deleteByMockBatch(supabase, 'notifications', 'notifications');
  total += await deleteByMockBatch(supabase, 'tickets', 'tickets');
  total += await deleteByMockBatch(supabase, 'messages', 'messages');
  total += await deleteByMockBatch(supabase, 'leads', 'leads');

  if (conversationIds.length > 0) {
    const { error, count } = await supabase
      .from('conversations')
      .delete({ count: 'exact' })
      .in('id', conversationIds);

    if (error) throw new Error(`Failed to delete mock conversations: ${error.message}`);
    total += count ?? 0;
    console.log(`  ✓ removed ${count ?? 0} conversations`);
  } else {
    console.log('  · no mock conversations found');
  }

  const kbRemoved = await purgeKnowledgeDataset(supabase, companyId);
  if (kbRemoved > 0) {
    console.log(`  ✓ removed ${kbRemoved} mock knowledge dataset(s)`);
  }

  console.log(`\nDone. Removed ${total} mock row(s) plus linked conversations/knowledge.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
