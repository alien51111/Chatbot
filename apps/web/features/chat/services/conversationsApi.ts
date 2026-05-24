import { apiFetch, getApiBaseUrl } from "@/services/api/client";

function isApiEnabled() {
  return Boolean(getApiBaseUrl());
}

export async function assignConversation(conversationId: string, agentId: string): Promise<void> {
  if (!isApiEnabled()) return;

  await apiFetch(`/conversations/${conversationId}/assign`, {
    method: "POST",
    body: JSON.stringify({ agentId }),
  });
}

export async function unassignConversation(conversationId: string): Promise<void> {
  if (!isApiEnabled()) return;

  await apiFetch(`/conversations/${conversationId}/unassign`, {
    method: "POST",
  });
}
