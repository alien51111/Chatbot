import type { TeamUser } from "@/features/settings/services/usersApi";
import type { TeamMemberOption } from "@/features/chat/services/teamApi";
import { MOCK_COMPANY_ID, daysAgo } from "./shared";

/**
 * The single team roster used across the whole demo dataset.
 *
 * The same people show up in Settings → Roles & Permissions, in the
 * Customer Support assignee picker, and as the agents handling the
 * demo conversations (via `assignedAgentId` / `senderProfileId`).
 */

export const MOCK_AGENT_IDS = {
  dana: "mock-user-dana",
  sara: "mock-user-sara",
  omar: "mock-user-omar",
  lina: "mock-user-lina",
  yousif: "mock-user-yousif",
  huda: "mock-user-huda",
} as const;

const SUPPORT_PERMISSIONS = [
  "conversations:read",
  "conversations:write",
  "conversations:assign",
  "leads:read",
];

const LOAN_OFFICER_PERMISSIONS = ["leads:read", "leads:write", "conversations:read"];

const ADMIN_PERMISSIONS = [
  "conversations:read",
  "conversations:write",
  "conversations:assign",
  "leads:read",
  "leads:write",
  "users:read",
  "users:write",
  "automation:read",
  "automation:write",
  "settings:write",
];

export const MOCK_TEAM_USERS: TeamUser[] = [
  {
    id: MOCK_AGENT_IDS.dana,
    companyId: MOCK_COMPANY_ID,
    email: "dana.rashid@vitas.iq",
    fullName: "Dana Rashid",
    role: "admin",
    permissions: ADMIN_PERMISSIONS,
    isActive: true,
    joinedAt: daysAgo(420),
  },
  {
    id: MOCK_AGENT_IDS.sara,
    companyId: MOCK_COMPANY_ID,
    email: "sara.ali@vitas.iq",
    fullName: "Sara Ali",
    role: "support_agent",
    permissions: SUPPORT_PERMISSIONS,
    isActive: true,
    joinedAt: daysAgo(260),
  },
  {
    id: MOCK_AGENT_IDS.omar,
    companyId: MOCK_COMPANY_ID,
    email: "omar.farouk@vitas.iq",
    fullName: "Omar Farouk",
    role: "support_agent",
    permissions: SUPPORT_PERMISSIONS,
    isActive: true,
    joinedAt: daysAgo(180),
  },
  {
    id: MOCK_AGENT_IDS.lina,
    companyId: MOCK_COMPANY_ID,
    email: "lina.karimi@vitas.iq",
    fullName: "Lina Karimi",
    role: "support_agent",
    permissions: SUPPORT_PERMISSIONS,
    isActive: true,
    joinedAt: daysAgo(95),
  },
  {
    id: MOCK_AGENT_IDS.yousif,
    companyId: MOCK_COMPANY_ID,
    email: "yousif.jabbar@vitas.iq",
    fullName: "Yousif Jabbar",
    role: "loan_officer",
    permissions: LOAN_OFFICER_PERMISSIONS,
    isActive: true,
    joinedAt: daysAgo(300),
  },
  {
    id: MOCK_AGENT_IDS.huda,
    companyId: MOCK_COMPANY_ID,
    email: "huda.salman@vitas.iq",
    fullName: "Huda Salman",
    role: "loan_officer",
    permissions: LOAN_OFFICER_PERMISSIONS,
    isActive: false,
    joinedAt: daysAgo(390),
  },
];

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
}

/** Active members only, in the shape the assignee pickers expect. */
export function getMockTeamMemberOptions(): TeamMemberOption[] {
  return MOCK_TEAM_USERS.filter((user) => user.isActive).map((user) => ({
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    email: user.email,
    initials: initialsOf(user.fullName),
  }));
}

export function getMockUsers(includeInactive = false): TeamUser[] {
  return includeInactive ? MOCK_TEAM_USERS : MOCK_TEAM_USERS.filter((user) => user.isActive);
}

export function findMockUser(userId: string): TeamUser | undefined {
  return MOCK_TEAM_USERS.find((user) => user.id === userId);
}
