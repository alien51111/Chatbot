import type { PlatformConversation, PlatformChannel } from "./platformConversations";

export type SupportMenuFilter = "inbox" | "important" | "drafts" | "trash" | "myAssigned" | "teamQueue";
export type InboxChannelFilter = "all" | "facebook" | "instagram" | "whatsapp";
export type SupportStatusFilter = "all" | "unread" | "in_progress" | "resolved" | "escalated";
export type SupportIssueFilter = "all" | "complaint" | "general" | "loan" | "other";

export type AiMenuFilter = "all" | "needsReview" | "escalated" | "trash";

/** Maps sidebar channel filter keys to canonical `PlatformChannel` values (handles WhatsApp vs `charAt` capitalization). */
export function inboxChannelToPlatformChannel(channel: InboxChannelFilter): PlatformChannel | null {
  if (channel === "all") return null;
  const map: Record<Exclude<InboxChannelFilter, "all">, PlatformChannel> = {
    facebook: "Facebook",
    instagram: "Instagram",
    whatsapp: "WhatsApp",
  };
  return map[channel];
}

export function effectiveSupportStatus(c: PlatformConversation): SupportStatusFilter {
  if (c.source !== "support") return "unread";
  if (c.escalated) return "escalated";
  return c.supportStatus ?? "unread";
}

function isAssignedToUser(c: PlatformConversation, currentUserId?: string | null): boolean {
  return Boolean(currentUserId && c.assignedAgentId === currentUserId);
}

function matchesSupportMenu(
  c: PlatformConversation,
  menu: SupportMenuFilter,
  currentUserId?: string | null,
): boolean {
  if (!c.inTrash && menu === "trash") return false;
  if (c.inTrash) return menu === "trash";

  switch (menu) {
    case "inbox":
      return true;
    case "important":
      return !!c.important;
    case "drafts":
      return !!c.isDraft;
    case "trash":
      return false;
    case "myAssigned":
      return isAssignedToUser(c, currentUserId);
    case "teamQueue":
      return !isAssignedToUser(c, currentUserId);
    default:
      return true;
  }
}

export function filterSupportInbox(
  conversations: PlatformConversation[],
  menu: SupportMenuFilter,
  channel: InboxChannelFilter,
  status: SupportStatusFilter,
  issue: SupportIssueFilter,
  currentUserId?: string | null,
): PlatformConversation[] {
  return conversations.filter((c) => {
    if (!matchesSupportMenu(c, menu, currentUserId)) return false;

    if (menu === "trash") return true;

    if (channel !== "all") {
      const want = inboxChannelToPlatformChannel(channel);
      if (!want || c.channel !== want) return false;
    }

    if (status !== "all" && effectiveSupportStatus(c) !== status) return false;

    if (issue !== "all" && c.issueType !== issue) return false;

    return true;
  });
}

/** Badge counts for each filter row (single-dimension, same semantics as filtering). */
export function getSupportInboxFilterCounts(
  conversations: PlatformConversation[],
  currentUserId?: string | null,
) {
  const countSupport = (predicate: (c: PlatformConversation) => boolean) =>
    conversations.filter(predicate).length;

  return {
    menu: {
      inbox: countSupport((c) => matchesSupportMenu(c, "inbox", currentUserId)),
      important: countSupport((c) => matchesSupportMenu(c, "important", currentUserId)),
      drafts: countSupport((c) => matchesSupportMenu(c, "drafts", currentUserId)),
      trash: countSupport((c) => !!c.inTrash),
      myAssigned: countSupport((c) => matchesSupportMenu(c, "myAssigned", currentUserId)),
      teamQueue: countSupport((c) => matchesSupportMenu(c, "teamQueue", currentUserId)),
    },
    channels: {
      facebook: countSupport((c) => !c.inTrash && c.channel === "Facebook"),
      instagram: countSupport((c) => !c.inTrash && c.channel === "Instagram"),
      whatsapp: countSupport((c) => !c.inTrash && c.channel === "WhatsApp"),
    },
    status: {
      all: countSupport((c) => !c.inTrash),
      unread: countSupport((c) => !c.inTrash && effectiveSupportStatus(c) === "unread"),
      inProgress: countSupport((c) => !c.inTrash && effectiveSupportStatus(c) === "in_progress"),
      resolved: countSupport((c) => !c.inTrash && effectiveSupportStatus(c) === "resolved"),
      escalated: countSupport((c) => !c.inTrash && effectiveSupportStatus(c) === "escalated"),
    },
    issue: {
      all: countSupport((c) => !c.inTrash),
      complaint: countSupport((c) => !c.inTrash && c.issueType === "complaint"),
      general: countSupport((c) => !c.inTrash && c.issueType === "general"),
      loan: countSupport((c) => !c.inTrash && c.issueType === "loan"),
      other: countSupport((c) => !c.inTrash && c.issueType === "other"),
    },
  } as const;
}

function matchesAiMenu(c: PlatformConversation, menu: AiMenuFilter): boolean {
  if (!c.inTrash && menu === "trash") return false;
  if (c.inTrash) return menu === "trash";

  // Escalated AI conversations leave the regular inbox and live only in the
  // "Escalated" filter until a human reply hands them to Customer Support.
  switch (menu) {
    case "all":
      return !c.escalated;
    case "needsReview":
      return !!c.needsAiReview && !c.escalated;
    case "escalated":
      return !!c.escalated;
    case "trash":
      return false;
    default:
      return !c.escalated;
  }
}

export function filterAiInbox(
  conversations: PlatformConversation[],
  menu: AiMenuFilter,
  channel: InboxChannelFilter
): PlatformConversation[] {
  return conversations.filter((c) => {
    if (!matchesAiMenu(c, menu)) return false;
    if (channel !== "all") {
      const want = inboxChannelToPlatformChannel(channel);
      if (!want || c.channel !== want) return false;
    }
    return true;
  });
}

export function getAiInboxFilterCounts(conversations: PlatformConversation[]) {
  const countAi = (predicate: (c: PlatformConversation) => boolean) =>
    conversations.filter(predicate).length;

  return {
    menu: {
      all: countAi((c) => matchesAiMenu(c, "all")),
      needsReview: countAi((c) => matchesAiMenu(c, "needsReview")),
      escalated: countAi((c) => matchesAiMenu(c, "escalated")),
      trash: countAi((c) => !!c.inTrash),
    },
    channels: {
      facebook: countAi((c) => !c.inTrash && !c.escalated && c.channel === "Facebook"),
      instagram: countAi((c) => !c.inTrash && !c.escalated && c.channel === "Instagram"),
      whatsapp: countAi((c) => !c.inTrash && !c.escalated && c.channel === "WhatsApp"),
    },
  } as const;
}

export function platformChannelToCardChannel(
  ch: PlatformChannel
): "facebook" | "instagram" | "whatsapp" | "website" {
  return ch === "Facebook" ? "facebook" : ch === "Instagram" ? "instagram" : "whatsapp";
}
