import type { ApiMessage } from "./messagesApi";
import type { TeamMemberOption } from "./teamApi";
import type { AuthUser } from "@/features/auth/types/authTypes";

export type TeamProfileLookup = {
  fullName: string;
  role: string;
};

export function agentFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return trimmed;
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

export function buildTeamByProfileId(
  members: TeamMemberOption[],
  currentUser?: AuthUser | null,
): Map<string, TeamProfileLookup> {
  const map = new Map<string, TeamProfileLookup>();
  for (const member of members) {
    map.set(member.id, { fullName: member.fullName, role: member.role });
  }
  if (currentUser?.id && !map.has(currentUser.id)) {
    map.set(currentUser.id, {
      fullName: currentUser.fullName,
      role: currentUser.role ?? "",
    });
  }
  return map;
}

function isAdminRole(role: string): boolean {
  return role === "admin";
}

/**
 * Label shown above agent messages, e.g. "Agent Ahmed" or "Agent not assigned".
 * Uses per-message sender profile + send-time assignment snapshot when present.
 */
export function resolveAgentMessageLabel(
  msg: ApiMessage,
  conversationAssignedAgentId: string | null | undefined,
  teamByProfileId: Map<string, TeamProfileLookup>,
  notAssignedLabel: string,
): string {
  const meta = msg.metadata ?? {};
  const profileId = msg.senderProfileId;
  const member = profileId ? teamByProfileId.get(profileId) : undefined;
  const role = member?.role ?? "";
  const isAdmin = isAdminRole(role);

  const hasAssignmentSnapshot = Object.prototype.hasOwnProperty.call(meta, "assignedAgentIdAtSend");
  const assignedAtSend = meta.assignedAgentIdAtSend as string | null | undefined;
  const unassignedAtSend = assignedAtSend === null || assignedAtSend === undefined;

  if (hasAssignmentSnapshot) {
    if (unassignedAtSend && isAdmin) {
      return `Agent ${notAssignedLabel}`;
    }
  } else if (!conversationAssignedAgentId && isAdmin && profileId) {
    return `Agent ${notAssignedLabel}`;
  }

  const storedName = typeof meta.agentDisplayName === "string" ? meta.agentDisplayName.trim() : "";
  if (storedName) {
    return `Agent ${agentFirstName(storedName)}`;
  }

  if (member?.fullName) {
    return `Agent ${agentFirstName(member.fullName)}`;
  }

  if (msg.senderRef?.trim()) {
    return `Agent ${agentFirstName(msg.senderRef)}`;
  }

  return `Agent ${notAssignedLabel}`;
}
