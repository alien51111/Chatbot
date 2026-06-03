import { createHash, randomUUID } from 'crypto';

export function generateIdempotencyKey(): string {
  return randomUUID();
}

export function buildIdempotencyKey(
  source: string,
  externalId: string,
): string {
  return createHash('sha256')
    .update(`${source}:${externalId}`)
    .digest('hex');
}

export async function isDuplicateMetaMessage(
  supabase: { from: (table: string) => any },
  metaMessageId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from('messages')
    .select('id, status')
    .eq('meta_message_id', metaMessageId)
    .neq('status', 'pending')
    .maybeSingle();

  return Boolean(data);
}
