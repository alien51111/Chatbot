export const NOTIFICATION_TYPES = {
  CONVERSATION_CREATED: 'conversation.created',
  CONVERSATION_AUTO_ASSIGNED: 'conversation.auto_assigned',
  CONVERSATION_MANUAL_ASSIGNED: 'conversation.manual_assigned',
  CONVERSATION_TRANSFERRED: 'conversation.transferred',
  CONVERSATION_CUSTOMER_MESSAGE: 'conversation.customer_message',
  CONVERSATION_ESCALATED: 'conversation.escalated',
  CONVERSATION_AI_REVIEW: 'conversation.ai_review',
  LEAD_NEW: 'lead.new',
  LEAD_QUALIFIED: 'lead.qualified',
  LEAD_NOT_QUALIFIED: 'lead.not_qualified',
} as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];

export const CONVERSATION_NOTIFICATION_TYPES = new Set<string>([
  NOTIFICATION_TYPES.CONVERSATION_CREATED,
  NOTIFICATION_TYPES.CONVERSATION_AUTO_ASSIGNED,
  NOTIFICATION_TYPES.CONVERSATION_MANUAL_ASSIGNED,
  NOTIFICATION_TYPES.CONVERSATION_TRANSFERRED,
  NOTIFICATION_TYPES.CONVERSATION_CUSTOMER_MESSAGE,
  NOTIFICATION_TYPES.CONVERSATION_ESCALATED,
  NOTIFICATION_TYPES.CONVERSATION_AI_REVIEW,
]);

export const LEAD_NOTIFICATION_TYPES = new Set<string>([
  NOTIFICATION_TYPES.LEAD_NEW,
  NOTIFICATION_TYPES.LEAD_QUALIFIED,
  NOTIFICATION_TYPES.LEAD_NOT_QUALIFIED,
]);

export function isConversationNotificationType(type: string): boolean {
  return CONVERSATION_NOTIFICATION_TYPES.has(type);
}

export function isLeadNotificationType(type: string): boolean {
  return LEAD_NOTIFICATION_TYPES.has(type);
}

export function formatChannelLabel(channel: string | null | undefined): string {
  if (!channel) return 'Unknown';
  const normalized = channel.toLowerCase();
  if (normalized === 'whatsapp') return 'WhatsApp';
  if (normalized === 'facebook') return 'Facebook';
  if (normalized === 'instagram') return 'Instagram';
  if (normalized === 'website') return 'Website';
  return channel.charAt(0).toUpperCase() + channel.slice(1);
}
