/** Deep-link into Customer Support after AI escalation. */
export function customerSupportEscalationHref(supportConversationId: string): string {
  const q = new URLSearchParams({ status: "escalated", thread: supportConversationId });
  return `/customer-support?${q.toString()}`;
}

/** Open a specific conversation in Customer Support (e.g. after replying from AI review). */
export function customerSupportThreadHref(conversationId: string): string {
  const q = new URLSearchParams({ thread: conversationId });
  return `/customer-support?${q.toString()}`;
}
