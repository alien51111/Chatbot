import type { ApiConversation } from "@/services/socket/types";
import type {
  PlatformChannel,
  PlatformConversation,
  SupportIssueType,
  SupportTicketStatus,
} from "./platformConversations";

function mapChannel(raw: string): PlatformChannel {
  const c = raw.toLowerCase();
  if (c === "facebook" || c === "messenger") return "Facebook";
  if (c === "instagram") return "Instagram";
  return "WhatsApp";
}

function formatTimeLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function ageDays(iso: string | null | undefined): number {
  if (!iso) return 0;
  return (Date.now() - new Date(iso).getTime()) / 86_400_000;
}

function mapIssueType(raw: string | null | undefined): SupportIssueType | undefined {
  if (raw === "complaint" || raw === "general" || raw === "loan" || raw === "other") {
    return raw;
  }
  return undefined;
}

function mapSupportStatus(conv: ApiConversation): SupportTicketStatus {
  if (conv.isEscalated || conv.status === "escalated") return "escalated";
  if (conv.status === "resolved" || conv.status === "closed") return "resolved";
  if (conv.status === "in_progress") return "in_progress";
  if (conv.unreadCount > 0 || conv.status === "open") return "unread";
  return "unread";
}

function mapActivityStatus(
  raw: string | null | undefined,
): PlatformConversation["activityStatus"] {
  if (raw === "qualified" || raw === "pending" || raw === "escalated") return raw;
  return "pending";
}

export function mapConversationToPlatform(
  conv: ApiConversation,
  assigneeName?: string | null,
): PlatformConversation {
  const tags = conv.tags ?? [];
  const lastAt = conv.lastMessageAt ?? conv.updatedAt ?? conv.createdAt;

  return {
    id: conv.id,
    source: conv.source === "ai" ? "ai" : "support",
    name: conv.customerName?.trim() || "Customer",
    snippet: conv.lastMessageSnippet?.trim() || "",
    timeLabel: formatTimeLabel(lastAt),
    daysAgo: ageDays(lastAt),
    channel: mapChannel(conv.channel),
    responseTimeMin: 0,
    activityStatus: mapActivityStatus(conv.activityStatus),
    escalated: conv.isEscalated || conv.status === "escalated",
    supportStatus: mapSupportStatus(conv),
    unread: conv.unreadCount > 0 ? conv.unreadCount : undefined,
    important: tags.includes("important"),
    issueType: mapIssueType(conv.issueType),
    isDraft: tags.includes("draft"),
    assignedAgentId: conv.assignedAgentId ?? undefined,
    handlerAgent: assigneeName ?? undefined,
    inTrash: conv.inTrash,
    needsAiReview: conv.needsAiReview,
    escalatedToSupportId:
      conv.escalatedToId ??
      (typeof conv.metadata?.supportConversationId === "string"
        ? conv.metadata.supportConversationId
        : undefined),
    readReceipt: conv.unreadCount === 0 && conv.lastMessageAt ? "delivered" : undefined,
  };
}

export function supportStatusToApiStatus(
  status: "unread" | "in_progress" | "resolved" | "escalated",
): { status: string; activityStatus?: string } {
  switch (status) {
    case "unread":
      return { status: "open" };
    case "in_progress":
      return { status: "in_progress" };
    case "resolved":
      return { status: "resolved" };
    case "escalated":
      return { status: "escalated", activityStatus: "escalated" };
    default:
      return { status: "open" };
  }
}
