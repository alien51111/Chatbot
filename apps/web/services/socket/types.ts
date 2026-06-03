import type { ApiMessage } from "@/features/chat/services/messagesApi";

/** Conversation row shape aligned with the Nest conversations API. */
export type ApiConversation = {
  id: string;
  channel: string;
  source: string;
  customerName: string;
  customerRef: string | null;
  status: string;
  priority: string | null;
  tags: string[];
  issueType: string | null;
  activityStatus: string | null;
  unreadCount: number;
  isEscalated: boolean;
  escalatedToId: string | null;
  escalatedFromId: string | null;
  assignedAgentId: string | null;
  lastMessageAt: string | null;
  lastMessageSnippet: string | null;
  inTrash: boolean;
  needsAiReview: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ConversationsListResponse = {
  conversations: ApiConversation[];
  total: number;
  limit: number;
  offset: number;
};

export type ConversationDetailResponse = {
  conversation: ApiConversation;
};

export type MessageNewPayload = Partial<ApiMessage> & {
  conversationId: string;
  /** Optional list-row patch when the server includes conversation metadata. */
  lastMessageSnippet?: string | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
};

export type ConversationUpdatedPayload = {
  conversationId: string;
  assignmentChanged?: boolean;
  assignedAgentId?: string | null;
  conversation?: Partial<ApiConversation>;
};

export type NotificationNewPayload = {
  id: string;
  companyId?: string;
  profileId?: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
  readAt?: string | null;
  createdAt: string;
};

export type TypingPayload = {
  conversationId: string;
  agentId?: string;
};

export type AutomationTriggeredPayload = {
  flowId?: string;
  action?: string;
  leadId?: string;
  payload?: Record<string, unknown>;
  triggeredBy?: string;
};
