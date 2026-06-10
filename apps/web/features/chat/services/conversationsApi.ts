"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import {
  assertMockWritesAllowed,
  filterMockConversations,
  isMockDataEnabled,
} from "@/lib/mockData";
import type {
  ApiConversation,
  ConversationDetailResponse,
  ConversationsListResponse,
} from "@/services/socket/types";

export type ConversationsListParams = {
  limit?: number;
  offset?: number;
  status?: string;
  channel?: string;
  search?: string;
  assignedAgentId?: string;
  inTrash?: boolean;
  source?: "support" | "ai";
  includeEscalated?: boolean;
};

export type UpdateConversationPayload = {
  status?: string;
  priority?: string;
  tags?: string[];
  issueType?: string;
  activityStatus?: string;
  inTrash?: boolean;
  isEscalated?: boolean;
  needsAiReview?: boolean;
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

function buildConversationsQuery(params?: ConversationsListParams): string {
  const query = new URLSearchParams();
  if (params?.limit != null) query.set("limit", String(params.limit));
  if (params?.offset != null) query.set("offset", String(params.offset));
  if (params?.status) query.set("status", params.status);
  if (params?.channel) query.set("channel", params.channel);
  if (params?.search) query.set("search", params.search);
  if (params?.assignedAgentId) query.set("assignedAgentId", params.assignedAgentId);
  if (params?.inTrash != null) query.set("inTrash", String(params.inTrash));
  if (params?.source) query.set("source", params.source);
  if (params?.includeEscalated) query.set("includeEscalated", "true");
  const suffix = query.toString();
  return suffix ? `?${suffix}` : "";
}

export async function fetchConversations(
  params?: ConversationsListParams,
): Promise<ConversationsListResponse> {
  if (isMockDataEnabled()) {
    const conversations = filterMockConversations(params);
    return {
      conversations,
      total: conversations.length,
      limit: params?.limit ?? conversations.length,
      offset: params?.offset ?? 0,
    };
  }

  if (!isApiEnabled()) {
    return { conversations: [], total: 0, limit: params?.limit ?? 50, offset: params?.offset ?? 0 };
  }

  return apiFetch<ConversationsListResponse>(`/conversations${buildConversationsQuery(params)}`);
}

export async function updateConversation(
  conversationId: string,
  payload: UpdateConversationPayload,
): Promise<ConversationDetailResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ConversationDetailResponse>(`/conversations/${conversationId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function assignConversation(conversationId: string, agentId: string): Promise<void> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) return;

  await apiFetch(`/conversations/${conversationId}/assign`, {
    method: "POST",
    body: JSON.stringify({ agentId }),
  });
}

export async function unassignConversation(conversationId: string): Promise<void> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) return;

  await apiFetch(`/conversations/${conversationId}/unassign`, {
    method: "POST",
  });
}

export async function archiveConversation(
  conversationId: string,
): Promise<ConversationDetailResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ConversationDetailResponse>(`/conversations/${conversationId}/archive`, {
    method: "POST",
  });
}

export async function reopenConversation(
  conversationId: string,
): Promise<ConversationDetailResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ConversationDetailResponse>(`/conversations/${conversationId}/reopen`, {
    method: "POST",
  });
}

export async function emptyTrash(): Promise<{ deleted: boolean }> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<{ deleted: boolean }>("/conversations/trash/empty", {
    method: "POST",
  });
}

export async function escalateConversation(
  conversationId: string,
  agentId?: string,
): Promise<ConversationDetailResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ConversationDetailResponse>(`/conversations/${conversationId}/escalate`, {
    method: "POST",
    body: JSON.stringify(agentId ? { agentId } : {}),
  });
}

function listParamsKey(params?: ConversationsListParams): Record<string, string> {
  return {
    limit: String(params?.limit ?? 100),
    offset: String(params?.offset ?? 0),
    status: params?.status ?? "",
    channel: params?.channel ?? "",
    search: params?.search ?? "",
    assignedAgentId: params?.assignedAgentId ?? "",
    inTrash: params?.inTrash != null ? String(params.inTrash) : "false",
    source: params?.source ?? "",
    includeEscalated: params?.includeEscalated ? "true" : "",
  };
}

export function useConversationsQuery(
  params?: ConversationsListParams,
  options?: { enabled?: boolean },
) {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.conversations.list(listParamsKey(params)),
    queryFn: () => fetchConversations(params),
    enabled: apiEnabled && (options?.enabled ?? true),
  });
}

export function useUpdateConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      payload,
    }: {
      conversationId: string;
      payload: UpdateConversationPayload;
    }) => updateConversation(conversationId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function useArchiveConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => archiveConversation(conversationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function useReopenConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => reopenConversation(conversationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function useEmptyTrashMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => emptyTrash(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function useEscalateConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ conversationId, agentId }: { conversationId: string; agentId?: string }) =>
      escalateConversation(conversationId, agentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function useAssignConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ conversationId, agentId }: { conversationId: string; agentId: string }) =>
      assignConversation(conversationId, agentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function useUnassignConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => unassignConversation(conversationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export function findApiConversationInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
): ApiConversation | undefined {
  const entries = queryClient.getQueriesData<ConversationsListResponse>({
    queryKey: queryKeys.conversations.all,
  });

  for (const [, data] of entries) {
    const match = data?.conversations?.find((c) => c.id === conversationId);
    if (match) return match;
  }

  return undefined;
}

export { isApiEnabled as isConversationsApiEnabled };
