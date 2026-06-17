import { formatTimeInTimeZone } from "@/lib/datetime/formatInTimeZone";
import type { ApiMessage } from "./messagesApi";
import type { ApiConversation } from "@/services/socket/types";
import type { AiReviewThread, SupportThread, ThreadMessage } from "./chatThreadContent";
import { resolveAgentMessageLabel, type TeamProfileLookup } from "./resolveAgentMessageLabel";

export type BuildSupportThreadOptions = {
  teamByProfileId: Map<string, TeamProfileLookup>;
  notAssignedLabel: string;
  aiAgentLabel: string;
};

function mapMessageToThreadMessage(
  msg: ApiMessage,
  customerName: string,
  conversationAssignedAgentId: string | null | undefined,
  conversationAvatarUrl: string,
  labelContext: BuildSupportThreadOptions | undefined,
  timeZone?: string,
): ThreadMessage {
  const isAi = msg.senderType === "ai";
  const isHumanAgent = msg.senderType === "agent";
  const isSystem = msg.senderType === "system";
  const isAgent = isAi || isHumanAgent || isSystem;
  const attachmentKind =
    msg.contentType === "image"
      ? "image"
      : msg.contentType === "document" || msg.contentType === "video"
        ? "file"
        : undefined;

  let agentLabel: string | undefined;
  if (isAi && labelContext) {
    agentLabel = labelContext.aiAgentLabel;
  } else if (isHumanAgent && labelContext) {
    agentLabel = resolveAgentMessageLabel(
      msg,
      conversationAssignedAgentId,
      labelContext.teamByProfileId,
      labelContext.notAssignedLabel,
    );
  }

  return {
    sender: isAgent ? "You" : customerName,
    text: msg.body ?? "",
    time: formatTimeInTimeZone(msg.sentAt ?? msg.receivedAt ?? msg.createdAt, timeZone),
    isAgent,
    agentLabel,
    avatarUrl: isAgent ? undefined : conversationAvatarUrl,
    internalOnly: msg.metadata?.internalOnly === true,
    attachmentUrl: msg.mediaUrl ?? undefined,
    attachmentKind,
    attachmentName:
      attachmentKind === "file"
        ? (msg.metadata?.fileName as string | undefined) ?? "Attachment"
        : undefined,
  };
}

export function buildSupportThread(
  conversation: ApiConversation,
  messages: ApiMessage[],
  timeZone?: string,
  labelContext?: BuildSupportThreadOptions,
): SupportThread {
  const customerName = conversation.customerName?.trim() || "Customer";
  const avatarUrl = `https://i.pravatar.cc/150?u=${encodeURIComponent(conversation.id)}`;

  return {
    phone: conversation.customerRef ?? "—",
    ticketId: conversation.customerRef ?? conversation.id.slice(0, 8).toUpperCase(),
    avatarUrl,
    issueLabel: conversation.issueType ?? undefined,
    messages: messages.map((msg) =>
      mapMessageToThreadMessage(
        msg,
        customerName,
        conversation.assignedAgentId,
        avatarUrl,
        labelContext,
        timeZone,
      ),
    ),
  };
}

function isAiSender(msg: ApiMessage): boolean {
  return msg.senderType === "ai" || msg.senderType === "system";
}

export function buildAiReviewThread(
  conversation: ApiConversation,
  messages: ApiMessage[],
  timeZone?: string,
  aiAgentLabel = "AI agent",
): AiReviewThread {
  const customerName = conversation.customerName?.trim() || "Customer";
  const avatarUrl = `https://i.pravatar.cc/150?u=${encodeURIComponent(conversation.id)}`;
  const summaryFromMetadata = conversation.metadata?.aiSummary;
  const summary =
    typeof summaryFromMetadata === "string" && summaryFromMetadata.trim()
      ? summaryFromMetadata.trim()
      : `${customerName} interacted with the AI assistant. Review the transcript below for full context and next steps.`;

  return {
    phone: conversation.customerRef ?? "—",
    avatarUrl,
    summary,
    messages: messages.map((msg) => {
      const ai = isAiSender(msg);
      return {
        sender: ai ? "You" : customerName,
        text: msg.body ?? "",
        time: formatTimeInTimeZone(msg.sentAt ?? msg.receivedAt ?? msg.createdAt, timeZone),
        isAgent: ai,
        agentLabel: ai ? aiAgentLabel : undefined,
        avatarUrl: ai ? undefined : avatarUrl,
      };
    }),
  };
}
