/**
 * Canonical conversation rows for Customer Support and AI Responses.
 * Dashboard and inbox sidebars derive counts from this data.
 */
export type PlatformChannel = "WhatsApp" | "Facebook" | "Instagram";

export type SupportTicketStatus = "unread" | "in_progress" | "resolved" | "escalated";

export type SupportIssueType = "complaint" | "general" | "loan" | "other";

export type ActivityPillStatus = "qualified" | "pending" | "escalated";

export type PlatformConversation = {
  id: string;
  source: "support" | "ai";
  name: string;
  snippet: string;
  timeLabel: string;
  /** Approximate age in days (fractional). Used for period filters and charts. */
  daysAgo: number;
  channel: PlatformChannel;
  /** Synthetic avg first-response time for this thread (minutes). */
  responseTimeMin: number;
  activityStatus: ActivityPillStatus;
  escalated: boolean;
  /** Support inbox */
  supportStatus?: SupportTicketStatus;
  unread?: number;
  important?: boolean;
  issueType?: SupportIssueType;
  isDraft?: boolean;
  assignedToMe?: boolean;
  /** Primary human handler (support queue metrics). */
  handlerAgent?: string;
  /** Assigned team member id (manual assignment). */
  assignedAgentId?: string;
  /** AI queue — linked support ticket after escalation. */
  escalatedToSupportId?: string;
  /** Support queue — originating AI conversation id. */
  escalatedFromAiId?: string;
  readReceipt?: "delivered";
  /** Support inbox — trash folder */
  inTrash?: boolean;
  /** AI review queue */
  needsAiReview?: boolean;
};

/** `daysAgo` = minutes / (24 * 60), hours / 24, or whole days */
export const SUPPORT_CONVERSATIONS: PlatformConversation[] = [
  {
    id: "sup-1",
    source: "support",
    name: "Mohammad Salem",
    snippet: "Sure! let me check the other in...",
    timeLabel: "3m ago",
    daysAgo: 3 / (24 * 60),
    channel: "WhatsApp",
    responseTimeMin: 2.4,
    activityStatus: "qualified",
    escalated: false,
    supportStatus: "unread",
    unread: 1,
    issueType: "general",
    assignedToMe: true,
    handlerAgent: "Ahmed Al-Rashid",
  },
  {
    id: "sup-2",
    source: "support",
    name: "Layla Ahmed",
    snippet: "Thank you!",
    timeLabel: "6m ago",
    daysAgo: 6 / (24 * 60),
    channel: "Facebook",
    responseTimeMin: 1.8,
    activityStatus: "pending",
    escalated: false,
    supportStatus: "in_progress",
    issueType: "loan",
    important: true,
    isDraft: true,
    readReceipt: "delivered",
    handlerAgent: "Sara Hamid",
  },
  {
    id: "sup-3",
    source: "support",
    name: "Sara Hassan",
    snippet: "Let the sky fall",
    timeLabel: "6m ago",
    daysAgo: 6 / (24 * 60),
    channel: "Instagram",
    responseTimeMin: 4.2,
    activityStatus: "pending",
    escalated: false,
    supportStatus: "resolved",
    issueType: "general",
    handlerAgent: "Ahmed Al-Rashid",
  },
  {
    id: "sup-4",
    source: "support",
    name: "Ahmed Kareem",
    snippet: "When it crumbles",
    timeLabel: "44m ago",
    daysAgo: 44 / (24 * 60),
    channel: "Facebook",
    responseTimeMin: 3.1,
    activityStatus: "escalated",
    escalated: true,
    supportStatus: "unread",
    unread: 1,
    issueType: "complaint",
    assignedToMe: true,
    handlerAgent: "Omar Farouk",
  },
  {
    id: "sup-5",
    source: "support",
    name: "Noor Ali",
    snippet: "We will stand tall",
    timeLabel: "56m ago",
    daysAgo: 56 / (24 * 60),
    channel: "WhatsApp",
    responseTimeMin: 5.6,
    activityStatus: "escalated",
    escalated: true,
    supportStatus: "in_progress",
    unread: 8,
    issueType: "complaint",
    handlerAgent: "Lina Karimi",
  },
  {
    id: "sup-6",
    source: "support",
    name: "Zainab Mustafa",
    snippet: "Can you help me with this?",
    timeLabel: "1h ago",
    daysAgo: 1 / 24,
    channel: "Instagram",
    responseTimeMin: 6.2,
    activityStatus: "pending",
    escalated: false,
    supportStatus: "in_progress",
    unread: 3,
    issueType: "loan",
    handlerAgent: "Sara Hamid",
  },
];

export const AI_REVIEW_CONVERSATIONS: PlatformConversation[] = [
  {
    id: "ai-1",
    source: "ai",
    name: "Ahmed Hassan",
    snippet: "مرحباً، أريد الاستفسار عن القروض...",
    timeLabel: "2 min",
    daysAgo: 2 / (24 * 60),
    channel: "WhatsApp",
    responseTimeMin: 1.2,
    activityStatus: "qualified",
    escalated: false,
    needsAiReview: true,
    unread: 2,
  },
  {
    id: "ai-2",
    source: "ai",
    name: "Sara Al-Jabouri",
    snippet: "What are the loan requirements?",
    timeLabel: "15 min",
    daysAgo: 15 / (24 * 60),
    channel: "Facebook",
    responseTimeMin: 2.9,
    activityStatus: "pending",
    escalated: false,
    needsAiReview: true,
  },
  {
    id: "ai-3",
    source: "ai",
    name: "Omar Ibrahim",
    snippet: "Can I apply for a loan online?",
    timeLabel: "1h",
    daysAgo: 1 / 24,
    channel: "Instagram",
    responseTimeMin: 3.4,
    activityStatus: "pending",
    escalated: false,
    needsAiReview: false,
  },
  {
    id: "ai-4",
    source: "ai",
    name: "Fatima Noor",
    snippet: "أين أقرب فرع لكم؟",
    timeLabel: "2h",
    daysAgo: 2 / 24,
    channel: "WhatsApp",
    responseTimeMin: 2.1,
    activityStatus: "qualified",
    escalated: false,
    needsAiReview: true,
    unread: 1,
  },
  {
    id: "ai-5",
    source: "ai",
    name: "Ali Karim",
    snippet: "I need information about microloans",
    timeLabel: "3h",
    daysAgo: 3 / 24,
    channel: "Facebook",
    responseTimeMin: 4.8,
    activityStatus: "pending",
    escalated: true,
    needsAiReview: true,
  },
];

export const ALL_PLATFORM_CONVERSATIONS: PlatformConversation[] = [
  ...SUPPORT_CONVERSATIONS,
  ...AI_REVIEW_CONVERSATIONS,
];
