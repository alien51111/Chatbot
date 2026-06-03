import type { NotificationNewPayload } from "@/services/socket/types";
import type { TranslationKey } from "@/lib/i18n/translations";

export const NOTIFICATION_TYPES = {
  CONVERSATION_CREATED: "conversation.created",
  CONVERSATION_AUTO_ASSIGNED: "conversation.auto_assigned",
  CONVERSATION_MANUAL_ASSIGNED: "conversation.manual_assigned",
  CONVERSATION_TRANSFERRED: "conversation.transferred",
  CONVERSATION_CUSTOMER_MESSAGE: "conversation.customer_message",
  CONVERSATION_ESCALATED: "conversation.escalated",
  CONVERSATION_AI_REVIEW: "conversation.ai_review",
  LEAD_NEW: "lead.new",
  LEAD_QUALIFIED: "lead.qualified",
  LEAD_NOT_QUALIFIED: "lead.not_qualified",
} as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];

export type NotificationCategory = "support" | "admin" | "lead" | "other";

export type NotificationPresentation = {
  category: NotificationCategory;
  labelKey: TranslationKey;
  cssClass:
    | "notifAdmin"
    | "notifAssignment"
    | "notifMessage"
    | "notifEscalation"
    | "notifAiReview"
    | "notifLead"
    | "notifOther";
};

const PRESENTATION: Record<string, NotificationPresentation> = {
  [NOTIFICATION_TYPES.CONVERSATION_CREATED]: {
    category: "admin",
    labelKey: "notifications.type.conversationCreated",
    cssClass: "notifAdmin",
  },
  [NOTIFICATION_TYPES.CONVERSATION_AUTO_ASSIGNED]: {
    category: "support",
    labelKey: "notifications.type.autoAssigned",
    cssClass: "notifAssignment",
  },
  [NOTIFICATION_TYPES.CONVERSATION_MANUAL_ASSIGNED]: {
    category: "support",
    labelKey: "notifications.type.manualAssigned",
    cssClass: "notifAssignment",
  },
  [NOTIFICATION_TYPES.CONVERSATION_TRANSFERRED]: {
    category: "support",
    labelKey: "notifications.type.transferred",
    cssClass: "notifAssignment",
  },
  [NOTIFICATION_TYPES.CONVERSATION_CUSTOMER_MESSAGE]: {
    category: "support",
    labelKey: "notifications.type.customerMessage",
    cssClass: "notifMessage",
  },
  [NOTIFICATION_TYPES.CONVERSATION_ESCALATED]: {
    category: "support",
    labelKey: "notifications.type.escalated",
    cssClass: "notifEscalation",
  },
  [NOTIFICATION_TYPES.CONVERSATION_AI_REVIEW]: {
    category: "support",
    labelKey: "notifications.type.aiReview",
    cssClass: "notifAiReview",
  },
  [NOTIFICATION_TYPES.LEAD_NEW]: {
    category: "lead",
    labelKey: "notifications.type.leadNew",
    cssClass: "notifLead",
  },
  [NOTIFICATION_TYPES.LEAD_QUALIFIED]: {
    category: "lead",
    labelKey: "notifications.type.leadQualified",
    cssClass: "notifLead",
  },
  [NOTIFICATION_TYPES.LEAD_NOT_QUALIFIED]: {
    category: "lead",
    labelKey: "notifications.type.leadNotQualified",
    cssClass: "notifLead",
  },
};

export function getNotificationPresentation(type: string | undefined): NotificationPresentation {
  if (type && PRESENTATION[type]) return PRESENTATION[type]!;
  return {
    category: "other",
    labelKey: "notifications.type.other",
    cssClass: "notifOther",
  };
}

export function isConversationNotificationType(type: string | undefined): boolean {
  if (!type) return false;
  return (
    type.startsWith("conversation.") ||
    type === NOTIFICATION_TYPES.CONVERSATION_CREATED
  );
}

export function isLeadNotificationType(type: string | undefined): boolean {
  if (!type) return false;
  return type.startsWith("lead.");
}

export function resolveNotificationHref(notification: NotificationNewPayload): string | null {
  const conversationId = notification.metadata?.conversationId;
  if (typeof conversationId === "string" && conversationId.trim()) {
    return `/customer-support?conversation=${encodeURIComponent(conversationId)}`;
  }

  const leadId = notification.metadata?.leadId;
  if (typeof leadId === "string" && leadId.trim()) {
    return `/qualifications?lead=${encodeURIComponent(leadId)}`;
  }

  if (isLeadNotificationType(notification.type)) {
    return "/qualifications";
  }

  if (isConversationNotificationType(notification.type)) {
    return "/customer-support";
  }

  return null;
}
