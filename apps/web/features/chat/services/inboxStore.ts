/**
 * Shared inbox state for Customer Support and AI Responses (localStorage until API).
 */

import type { SupportThread } from "./chatThreadContent";
import { AI_THREAD_BY_ID, SUPPORT_THREAD_BY_ID } from "./chatThreadContent";
import {
  AI_REVIEW_CONVERSATIONS,
  SUPPORT_CONVERSATIONS,
  type PlatformConversation,
} from "./platformConversations";

const STORAGE_KEY = "kt-vitas-inbox-store";
const INBOX_EVENT = "kt-inbox-change";

/** Human agents active in the Customer Support queue (from mock handler assignments). */
export const SUPPORT_TEAM_AGENTS = [
  "Ahmed Al-Rashid",
  "Sara Hamid",
  "Omar Farouk",
  "Lina Karimi",
] as const;

export type SupportTeamAgent = (typeof SUPPORT_TEAM_AGENTS)[number];

type PersistedInbox = {
  supportConversations: PlatformConversation[];
  aiConversations: PlatformConversation[];
  /** Threads for tickets created from AI escalation (key = support conversation id). */
  supportThreads: Record<string, SupportThread>;
};

function notifyInboxListeners(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(INBOX_EVENT));
}

export function subscribeInbox(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(INBOX_EVENT, callback);
  return () => window.removeEventListener(INBOX_EVENT, callback);
}

function readPersisted(): PersistedInbox | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as PersistedInbox;
    if (!v || !Array.isArray(v.supportConversations) || !Array.isArray(v.aiConversations)) return null;
    return {
      supportConversations: v.supportConversations,
      aiConversations: v.aiConversations,
      supportThreads: v.supportThreads && typeof v.supportThreads === "object" ? v.supportThreads : {},
    };
  } catch {
    return null;
  }
}

function writePersisted(data: PersistedInbox): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    notifyInboxListeners();
  } catch (e) {
    console.warn("[inboxStore] persist failed", e);
  }
}

function seedInbox(): PersistedInbox {
  return {
    supportConversations: SUPPORT_CONVERSATIONS.map((c) => ({ ...c })),
    aiConversations: AI_REVIEW_CONVERSATIONS.map((c) => ({ ...c })),
    supportThreads: {},
  };
}

export function loadInboxSnapshot(): PersistedInbox {
  const parsed = readPersisted();
  if (!parsed) {
    const seed = seedInbox();
    writePersisted(seed);
    return seed;
  }
  return parsed;
}

export function loadSupportConversations(): PlatformConversation[] {
  return loadInboxSnapshot().supportConversations;
}

export function loadAiConversations(): PlatformConversation[] {
  return loadInboxSnapshot().aiConversations;
}

export function loadMergedSupportThreads(): Record<string, SupportThread> {
  const { supportThreads } = loadInboxSnapshot();
  const base: Record<string, SupportThread> = {};
  for (const [k, v] of Object.entries(SUPPORT_THREAD_BY_ID)) {
    base[k] = { ...v, messages: v.messages.map((m) => ({ ...m })) };
  }
  for (const [k, v] of Object.entries(supportThreads)) {
    base[k] = { ...v, messages: v.messages.map((m) => ({ ...m })) };
  }
  return base;
}

export function persistInbox(partial: Partial<PersistedInbox>): void {
  const current = loadInboxSnapshot();
  writePersisted({
    supportConversations: partial.supportConversations ?? current.supportConversations,
    aiConversations: partial.aiConversations ?? current.aiConversations,
    supportThreads: partial.supportThreads ?? current.supportThreads,
  });
}

export function supportIdForAiEscalation(aiId: string): string {
  return `sup-from-${aiId}`;
}

export type EscalateAiResult = {
  supportConversationId: string;
  agentName: string;
};

/** Mark AI thread escalated and create/update linked Customer Support ticket. */
export function escalateAiToSupport(aiConversationId: string, agentName: string): EscalateAiResult | null {
  const snapshot = loadInboxSnapshot();
  const aiRow = snapshot.aiConversations.find((c) => c.id === aiConversationId);
  if (!aiRow) return null;

  const supportId = supportIdForAiEscalation(aiConversationId);
  const nowLabel = "just now";
  const snippet = `Escalated from AI · assigned to ${agentName}`;

  const aiNext = snapshot.aiConversations.map((c) =>
    c.id === aiConversationId
      ? {
          ...c,
          escalated: true,
          needsAiReview: false,
          escalatedToSupportId: supportId,
          snippet: `Escalated to ${agentName}`,
          timeLabel: nowLabel,
        }
      : c,
  );

  const existingSupport = snapshot.supportConversations.find((c) => c.id === supportId);
  const supportRow: PlatformConversation = existingSupport
    ? {
        ...existingSupport,
        escalated: true,
        supportStatus: "in_progress",
        handlerAgent: agentName,
        snippet,
        timeLabel: nowLabel,
        escalatedFromAiId: aiConversationId,
        activityStatus: "escalated",
      }
    : {
        id: supportId,
        source: "support",
        name: aiRow.name,
        snippet,
        timeLabel: nowLabel,
        daysAgo: aiRow.daysAgo,
        channel: aiRow.channel,
        responseTimeMin: aiRow.responseTimeMin,
        activityStatus: "escalated",
        escalated: true,
        supportStatus: "in_progress",
        unread: 1,
        issueType: "general",
        handlerAgent: agentName,
        escalatedFromAiId: aiConversationId,
      };

  const supportNext = existingSupport
    ? snapshot.supportConversations.map((c) => (c.id === supportId ? supportRow : c))
    : [supportRow, ...snapshot.supportConversations];

  const aiThread = AI_THREAD_BY_ID[aiConversationId];
  const supportThreads = { ...snapshot.supportThreads };
  if (aiThread) {
    supportThreads[supportId] = {
      phone: aiThread.phone,
      ticketId: `VT-AI-${aiConversationId.replace(/^ai-/, "").toUpperCase()}`,
      avatarUrl: aiThread.avatarUrl,
      issueLabel: "Escalated from AI",
      messages: aiThread.messages.map((m) => ({ ...m })),
    };
  }

  writePersisted({
    supportConversations: supportNext,
    aiConversations: aiNext,
    supportThreads,
  });

  return { supportConversationId: supportId, agentName };
}

/** Query params for deep-linking into Customer Support after escalation. */
export function customerSupportEscalationHref(supportConversationId: string): string {
  const q = new URLSearchParams({ status: "escalated", thread: supportConversationId });
  return `/customer-support?${q.toString()}`;
}

export function assignSupportConversation(
  conversationId: string,
  member: { id: string; fullName: string },
  currentUserId?: string,
): void {
  const snapshot = loadInboxSnapshot();
  const supportNext = snapshot.supportConversations.map((c) => {
    if (c.id !== conversationId) return c;
    return {
      ...c,
      handlerAgent: member.fullName,
      assignedAgentId: member.id,
      assignedToMe: currentUserId ? member.id === currentUserId : c.assignedToMe,
      supportStatus: c.supportStatus === "unread" ? ("in_progress" as const) : c.supportStatus,
    };
  });

  writePersisted({
    supportConversations: supportNext,
    aiConversations: snapshot.aiConversations,
    supportThreads: snapshot.supportThreads,
  });
}

export function unassignSupportConversation(conversationId: string): void {
  const snapshot = loadInboxSnapshot();
  const supportNext = snapshot.supportConversations.map((c) => {
    if (c.id !== conversationId) return c;
    return {
      ...c,
      handlerAgent: undefined,
      assignedAgentId: undefined,
      assignedToMe: false,
    };
  });

  writePersisted({
    supportConversations: supportNext,
    aiConversations: snapshot.aiConversations,
    supportThreads: snapshot.supportThreads,
  });
}
