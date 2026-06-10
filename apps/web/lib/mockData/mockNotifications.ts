import type { ApiNotification } from "@/features/settings/services/notificationsApi";
import { MOCK_CONVERSATION_IDS } from "./mockConversations";
import { MOCK_LEAD_IDS } from "./mockLeads";
import { MOCK_AGENT_IDS } from "./mockTeam";
import { hoursAgo, minutesAgo, daysAgo } from "./shared";

/**
 * In-app notifications tied to events in the demo dataset —
 * escalations, new qualified leads, and assignments.
 */

export const MOCK_NOTIFICATIONS: ApiNotification[] = [
  {
    id: "mock-notif-001",
    type: "escalation",
    title: "Conversation escalated",
    body: "Rania Aziz was escalated from AI to support — complaint about missing document replies.",
    metadata: {
      conversationId: MOCK_CONVERSATION_IDS.supRania,
      agentId: MOCK_AGENT_IDS.omar,
    },
    readAt: null,
    createdAt: hoursAgo(2),
  },
  {
    id: "mock-notif-002",
    type: "new_lead",
    title: "New qualified lead",
    body: "Ahmed Mahmoud pre-qualified via WhatsApp — 5,000,000 IQD personal loan (Baghdad Central).",
    metadata: {
      leadId: MOCK_LEAD_IDS.ahmed,
      conversationId: MOCK_CONVERSATION_IDS.aiAhmed,
    },
    readAt: hoursAgo(1),
    createdAt: hoursAgo(1),
  },
  {
    id: "mock-notif-003",
    type: "assignment",
    title: "Conversation assigned to you",
    body: "Mariam Khalil's loan status inquiry was assigned to Sara Ali.",
    metadata: {
      conversationId: MOCK_CONVERSATION_IDS.supMariam,
      agentId: MOCK_AGENT_IDS.sara,
    },
    readAt: null,
    createdAt: minutesAgo(150),
  },
  {
    id: "mock-notif-004",
    type: "new_lead",
    title: "Loan offer accepted",
    body: "Yasmin Omar accepted a small business loan offer — 12,000,000 IQD (Erbil Main).",
    metadata: {
      leadId: MOCK_LEAD_IDS.yasmin,
      conversationId: MOCK_CONVERSATION_IDS.aiYasmin,
    },
    readAt: null,
    createdAt: daysAgo(1),
  },
  {
    id: "mock-notif-005",
    type: "ai_review",
    title: "AI review needed",
    body: "Tariq Saadi paused mid-flow — residency answer needs review.",
    metadata: {
      conversationId: MOCK_CONVERSATION_IDS.aiTariq,
      leadId: MOCK_LEAD_IDS.tariq,
    },
    readAt: null,
    createdAt: minutesAgo(30),
  },
];

export function getMockNotifications(limit = 50): ApiNotification[] {
  return MOCK_NOTIFICATIONS.slice(0, limit);
}
