import { formatTimeInTimeZone } from "@/lib/datetime/formatInTimeZone";
import type { ApiMessage } from "./messagesApi";
import type { ApiConversation } from "@/services/socket/types";
import type { AiReviewThread, SupportThread, ThreadMessage } from "./chatThreadContent";
import { resolveAgentMessageLabel, type TeamProfileLookup } from "./resolveAgentMessageLabel";

export type BuildSupportThreadOptions = {
  teamByProfileId: Map<string, TeamProfileLookup>;
  notAssignedLabel: string;
};

function mapMessageToThreadMessage(
  msg: ApiMessage,
  customerName: string,
  conversationAssignedAgentId: string | null | undefined,
  labelContext: BuildSupportThreadOptions | undefined,
  timeZone?: string,
): ThreadMessage {
  const isAgent = msg.senderType === "agent" || msg.senderType === "system";
  const attachmentKind =
    msg.contentType === "image"
      ? "image"
      : msg.contentType === "document" || msg.contentType === "video"
        ? "file"
        : undefined;

  const agentLabel =
    isAgent && msg.senderType === "agent" && labelContext
      ? resolveAgentMessageLabel(
          msg,
          conversationAssignedAgentId,
          labelContext.teamByProfileId,
          labelContext.notAssignedLabel,
        )
      : undefined;

  return {
    sender: isAgent ? "You" : customerName,
    text: msg.body ?? "",
    time: formatTimeInTimeZone(msg.sentAt ?? msg.receivedAt ?? msg.createdAt, timeZone),
    isAgent,
    agentLabel,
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

  return {
    phone: conversation.customerRef ?? "—",
    ticketId: conversation.customerRef ?? conversation.id.slice(0, 8).toUpperCase(),
    avatarUrl: `https://i.pravatar.cc/150?u=${encodeURIComponent(conversation.id)}`,
    issueLabel: conversation.issueType ?? undefined,
    messages: messages.map((msg) =>
      mapMessageToThreadMessage(msg, customerName, conversation.assignedAgentId, labelContext, timeZone),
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
        sender: ai ? "AI Assistant" : customerName,
        text: msg.body ?? "",
        time: formatTimeInTimeZone(msg.sentAt ?? msg.receivedAt ?? msg.createdAt, timeZone),
        isAgent: ai,
        avatarUrl: ai ? undefined : avatarUrl,
      };
    }),
  };
}
