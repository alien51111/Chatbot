import type { TeamUser } from "./usersApi";
import { normalizeRole, ROLES, type FeatureAccessMap } from "@/lib/permissions";
import { loadCustomPermissions } from "@/lib/permissions/storage";

const AVATAR_COLORS = [
  "var(--brand-primary)",
  "var(--status-in-progress)",
  "#9b59b6",
  "#e67e22",
  "#3498db",
];

export type TeamMemberRow = {
  id: string;
  name: string;
  email: string;
  initials: string;
  avatarColor: string;
  roleId: string;
  active: boolean;
  customPermissions: FeatureAccessMap | null;
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
}

export function apiRoleToUiRoleId(role: string): string {
  const normalized = normalizeRole(role);
  if (normalized === ROLES.ADMIN) return ROLES.ADMIN;
  if (normalized === ROLES.LOAN_OFFICER) return ROLES.LOAN_OFFICER;
  return ROLES.SUPPORT_AGENT;
}

export function uiRoleIdToApiRole(roleId: string): string {
  if (roleId === ROLES.ADMIN) return ROLES.ADMIN;
  if (roleId === ROLES.LOAN_OFFICER) return ROLES.LOAN_OFFICER;
  return ROLES.SUPPORT_AGENT;
}

export function mapTeamUserToMember(user: TeamUser, index: number): TeamMemberRow {
  const roleId = apiRoleToUiRoleId(user.role);
  const customFromStorage = loadCustomPermissions(user.id);

  return {
    id: user.id,
    name: user.fullName,
    email: user.email,
    initials: initialsFromName(user.fullName),
    avatarColor: AVATAR_COLORS[index % AVATAR_COLORS.length]!,
    roleId,
    active: user.isActive,
    customPermissions: (customFromStorage as FeatureAccessMap | null) ?? null,
  };
}

export function effectiveMemberPermissions(
  member: TeamMemberRow,
  rolePermissions: FeatureAccessMap,
): FeatureAccessMap {
  if (member.customPermissions) return { ...member.customPermissions };
  return { ...rolePermissions };
}
