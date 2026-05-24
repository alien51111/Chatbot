/** Deep-link into Customer Support after AI escalation. */
export function customerSupportEscalationHref(supportConversationId: string): string {
  const q = new URLSearchParams({ status: "escalated", thread: supportConversationId });
  return `/customer-support?${q.toString()}`;
}
