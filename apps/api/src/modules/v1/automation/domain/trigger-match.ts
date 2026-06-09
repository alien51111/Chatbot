export const FLOW_TRIGGER_CHANNELS = ['whatsapp', 'facebook', 'instagram'] as const;
export type FlowTriggerChannel = (typeof FLOW_TRIGGER_CHANNELS)[number];

export function normalizeConversationChannel(channel: string): FlowTriggerChannel | string {
  const ch = channel.trim().toLowerCase();
  if (ch === 'messenger') return 'facebook';
  return ch;
}

/** Empty or missing channels means the flow applies to all channels. */
export function triggerMatchesChannel(
  triggerChannels: unknown,
  conversationChannel: string,
): boolean {
  if (!Array.isArray(triggerChannels) || triggerChannels.length === 0) {
    return true;
  }

  const normalized = normalizeConversationChannel(conversationChannel);
  return triggerChannels.some(
    (entry) => normalizeConversationChannel(String(entry)) === normalized,
  );
}

export function compareFlowPriority(
  a: { priority?: number | null; created_at?: string | null },
  b: { priority?: number | null; created_at?: string | null },
): number {
  const priorityDiff = Number(b.priority ?? 0) - Number(a.priority ?? 0);
  if (priorityDiff !== 0) return priorityDiff;

  const aCreated = a.created_at ? Date.parse(String(a.created_at)) : 0;
  const bCreated = b.created_at ? Date.parse(String(b.created_at)) : 0;
  return bCreated - aCreated;
}
