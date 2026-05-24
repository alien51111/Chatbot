import type { QueryClient } from "@tanstack/react-query";
import type { Socket } from "socket.io-client";
import { queryKeys } from "@/services/api/queryKeys";
import { useNotificationsStore } from "@/stores/notificationsStore";
import { useTypingStore } from "@/stores/typingStore";
import type {
  AutomationTriggeredPayload,
  ConversationUpdatedPayload,
  ConversationsListResponse,
  MessageNewPayload,
  NotificationNewPayload,
  TypingPayload,
} from "./types";

type ListenerRegistration = {
  event: string;
  handler: (...args: unknown[]) => void;
};

let activeListeners: ListenerRegistration[] | null = null;

function snippetFromMessage(payload: MessageNewPayload): string {
  if (payload.lastMessageSnippet != null) return payload.lastMessageSnippet;
  if (payload.body?.trim()) return payload.body.trim().slice(0, 120);
  return payload.contentType && payload.contentType !== "text" ? payload.contentType : "";
}

function timestampFromMessage(payload: MessageNewPayload): string {
  return payload.lastMessageAt ?? payload.createdAt ?? payload.sentAt ?? new Date().toISOString();
}

function shouldIncrementUnread(payload: MessageNewPayload): boolean {
  if (payload.unreadCount != null) return false;
  return payload.senderType === "customer";
}

function patchConversationsListCache(
  queryClient: QueryClient,
  conversationId: string,
  patch: (conversation: ConversationsListResponse["conversations"][number]) =>
    ConversationsListResponse["conversations"][number],
): void {
  queryClient.setQueriesData<ConversationsListResponse>(
    { queryKey: queryKeys.conversations.all },
    (current) => {
      if (!current?.conversations?.length) return current;

      let changed = false;
      const conversations = current.conversations.map((conversation) => {
        if (conversation.id !== conversationId) return conversation;
        changed = true;
        return patch(conversation);
      });

      return changed ? { ...current, conversations } : current;
    },
  );
}

function invalidateAnalytics(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
}

function handleMessageNew(queryClient: QueryClient, payload: MessageNewPayload): void {
  const conversationId = payload.conversationId;
  if (!conversationId) return;

  void queryClient.invalidateQueries({
    queryKey: [...queryKeys.messages.all, conversationId],
  });

  const snippet = snippetFromMessage(payload);
  const lastMessageAt = timestampFromMessage(payload);
  const incrementUnread = shouldIncrementUnread(payload);

  patchConversationsListCache(queryClient, conversationId, (conversation) => ({
    ...conversation,
    lastMessageSnippet: snippet || conversation.lastMessageSnippet,
    lastMessageAt,
    unreadCount:
      payload.unreadCount ??
      (incrementUnread ? conversation.unreadCount + 1 : conversation.unreadCount),
    updatedAt: lastMessageAt,
  }));

  invalidateAnalytics(queryClient);
}

function invalidateConversations(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
  invalidateAnalytics(queryClient);
}

function handleConversationLifecycle(queryClient: QueryClient): void {
  invalidateConversations(queryClient);
}

function handleConversationAssigned(
  queryClient: QueryClient,
  payload: { conversationId?: string; agent?: { id: string; fullName?: string } },
): void {
  const conversationId = payload.conversationId;
  if (!conversationId) {
    invalidateConversations(queryClient);
    return;
  }

  patchConversationsListCache(queryClient, conversationId, (conversation) => ({
    ...conversation,
    assignedAgentId: payload.agent?.id ?? conversation.assignedAgentId,
    status: conversation.status === "open" ? "in_progress" : conversation.status,
    updatedAt: new Date().toISOString(),
  }));

  invalidateConversations(queryClient);
}

function handleConversationUnassigned(
  queryClient: QueryClient,
  payload: { conversationId?: string },
): void {
  const conversationId = payload.conversationId;
  if (!conversationId) {
    invalidateConversations(queryClient);
    return;
  }

  patchConversationsListCache(queryClient, conversationId, (conversation) => ({
    ...conversation,
    assignedAgentId: null,
    status: "open",
    updatedAt: new Date().toISOString(),
  }));

  invalidateConversations(queryClient);
}

function invalidateQualifications(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: queryKeys.qualifications.all });
  invalidateAnalytics(queryClient);
}

function isQualificationsNotification(payload: NotificationNewPayload): boolean {
  const type = payload.type?.toLowerCase() ?? "";
  return (
    type.includes("lead") ||
    type.includes("qualification") ||
    type.includes("qualified") ||
    payload.metadata?.leadId != null
  );
}

function isConversationNotification(payload: NotificationNewPayload): boolean {
  const type = payload.type?.toLowerCase() ?? "";
  return type.includes("conversation") || type.includes("message") || payload.metadata?.conversationId != null;
}

function handleConversationUpdated(
  queryClient: QueryClient,
  payload: ConversationUpdatedPayload,
): void {
  const { conversationId } = payload;
  if (!conversationId) return;

  void queryClient.invalidateQueries({
    queryKey: queryKeys.conversations.all,
  });
  invalidateAnalytics(queryClient);

  const assignmentChanged =
    payload.assignmentChanged === true ||
    payload.conversation?.assignedAgentId !== undefined ||
    payload.assignedAgentId !== undefined;

  if (assignmentChanged) {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.conversations.detail(conversationId),
    });
  }
}

function handleNotificationNew(queryClient: QueryClient, payload: NotificationNewPayload): void {
  useNotificationsStore.getState().addNotification(payload);
  if (isQualificationsNotification(payload)) {
    invalidateQualifications(queryClient);
  }
  if (isConversationNotification(payload)) {
    invalidateConversations(queryClient);
  }
}

function handleAutomationTriggered(
  queryClient: QueryClient,
  _payload: AutomationTriggeredPayload,
): void {
  invalidateQualifications(queryClient);
  void queryClient.invalidateQueries({ queryKey: queryKeys.flows.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.knowledge.all });
}

function handleTypingStart(payload: TypingPayload): void {
  if (!payload.conversationId) return;
  useTypingStore.getState().setTyping(payload.conversationId, true);
}

function handleTypingStop(payload: TypingPayload): void {
  if (!payload.conversationId) return;
  useTypingStore.getState().setTyping(payload.conversationId, false);
}

export function attachSocketListeners(socket: Socket, queryClient: QueryClient): void {
  detachSocketListeners(socket);

  const onMessageNew = (payload: MessageNewPayload) => handleMessageNew(queryClient, payload);
  const onConversationUpdated = (payload: ConversationUpdatedPayload) =>
    handleConversationUpdated(queryClient, payload);
  const onNotificationNew = (payload: NotificationNewPayload) =>
    handleNotificationNew(queryClient, payload);
  const onAutomationTriggered = (payload: AutomationTriggeredPayload) =>
    handleAutomationTriggered(queryClient, payload);
  const onConversationAssigned = (payload: { conversationId?: string; agent?: { id: string; fullName?: string } }) =>
    handleConversationAssigned(queryClient, payload);
  const onConversationUnassigned = (payload: { conversationId?: string }) =>
    handleConversationUnassigned(queryClient, payload);
  const onConversationLifecycle = () => handleConversationLifecycle(queryClient);
  const onTypingStart = (payload: TypingPayload) => handleTypingStart(payload);
  const onTypingStop = (payload: TypingPayload) => handleTypingStop(payload);

  socket.on("message:new", onMessageNew);
  socket.on("conversation:updated", onConversationUpdated);
  socket.on("notification:new", onNotificationNew);
  socket.on("automation:triggered", onAutomationTriggered);
  socket.on("conversation:assigned", onConversationAssigned);
  socket.on("conversation:unassigned", onConversationUnassigned);
  socket.on("conversation:closed", onConversationLifecycle);
  socket.on("conversation:reopened", onConversationLifecycle);
  socket.on("conversation:archived", onConversationLifecycle);
  socket.on("conversation:transferred", onConversationLifecycle);
  socket.on("typing:start", onTypingStart);
  socket.on("typing:stop", onTypingStop);

  activeListeners = [
    { event: "message:new", handler: onMessageNew as (...args: unknown[]) => void },
    {
      event: "conversation:updated",
      handler: onConversationUpdated as (...args: unknown[]) => void,
    },
    { event: "notification:new", handler: onNotificationNew as (...args: unknown[]) => void },
    {
      event: "automation:triggered",
      handler: onAutomationTriggered as (...args: unknown[]) => void,
    },
    {
      event: "conversation:assigned",
      handler: onConversationAssigned as (...args: unknown[]) => void,
    },
    {
      event: "conversation:unassigned",
      handler: onConversationUnassigned as (...args: unknown[]) => void,
    },
    {
      event: "conversation:closed",
      handler: onConversationLifecycle as (...args: unknown[]) => void,
    },
    {
      event: "conversation:reopened",
      handler: onConversationLifecycle as (...args: unknown[]) => void,
    },
    {
      event: "conversation:archived",
      handler: onConversationLifecycle as (...args: unknown[]) => void,
    },
    {
      event: "conversation:transferred",
      handler: onConversationLifecycle as (...args: unknown[]) => void,
    },
    { event: "typing:start", handler: onTypingStart as (...args: unknown[]) => void },
    { event: "typing:stop", handler: onTypingStop as (...args: unknown[]) => void },
  ];
}

export function detachSocketListeners(socket: Socket): void {
  if (!activeListeners) return;

  for (const { event, handler } of activeListeners) {
    socket.off(event, handler);
  }

  activeListeners = null;
}

export function resetSocketEphemeralState(): void {
  useTypingStore.getState().reset();
}
