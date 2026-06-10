"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { assertMockWritesAllowed, getMockMessages, isMockDataEnabled } from "@/lib/mockData";

export type MessageContentType = "text" | "image" | "audio" | "document" | "video" | "template";

export type ApiMessage = {
  id: string;
  conversationId: string;
  metaMessageId: string | null;
  channel: string;
  senderType: string;
  senderRef: string | null;
  senderProfileId: string | null;
  contentType: MessageContentType;
  body: string | null;
  mediaUrl: string | null;
  status: string;
  receivedAt: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type FetchMessagesParams = {
  limit?: number;
  offset?: number;
};

export type MessagesListResponse = {
  messages: ApiMessage[];
  total: number;
  limit: number;
  offset: number;
};

export type SendMessagePayload = {
  conversationId: string;
  text?: string;
  contentType?: MessageContentType;
  mediaUrl?: string;
  internalOnly?: boolean;
};

export type SendMessageResponse = {
  message: ApiMessage;
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

function buildMessagesQuery(params?: FetchMessagesParams): string {
  const query = new URLSearchParams();
  if (params?.limit != null) query.set("limit", String(params.limit));
  if (params?.offset != null) query.set("offset", String(params.offset));
  const suffix = query.toString();
  return suffix ? `?${suffix}` : "";
}

export async function fetchMessages(
  conversationId: string,
  params?: FetchMessagesParams,
): Promise<MessagesListResponse> {
  if (isMockDataEnabled()) {
    const messages = getMockMessages(conversationId);
    return {
      messages,
      total: messages.length,
      limit: params?.limit ?? messages.length,
      offset: params?.offset ?? 0,
    };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<MessagesListResponse>(
    `/conversations/${conversationId}/messages${buildMessagesQuery(params)}`,
  );
}

export async function sendMessage(payload: SendMessagePayload): Promise<SendMessageResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  const { conversationId, ...body } = payload;
  return apiFetch<SendMessageResponse>(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function useMessagesQuery(
  conversationId: string | null | undefined,
  params?: FetchMessagesParams,
) {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.messages.byConversation(conversationId ?? "", {
      limit: String(params?.limit ?? 50),
      offset: String(params?.offset ?? 0),
    }),
    queryFn: () => fetchMessages(conversationId!, params),
    enabled: apiEnabled && Boolean(conversationId),
  });
}

export function useSendMessageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SendMessagePayload) => sendMessage(payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...queryKeys.messages.all, variables.conversationId],
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    },
  });
}

export { isApiEnabled as isMessagesApiEnabled };
