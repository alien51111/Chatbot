"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, isApiConfigured, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { memberInitials } from "@/lib/roleLabels";

export type TeamMemberOption = {
  id: string;
  fullName: string;
  role: string;
  email: string;
  initials: string;
};

export const MOCK_TEAM_MEMBERS: TeamMemberOption[] = [
  { id: "tm-sara", fullName: "Sara Ali", role: "support_agent", email: "sara.ali@vitas.iq", initials: "SA" },
  { id: "tm-ahmed", fullName: "Ahmed Hassan", role: "loan_officer", email: "ahmed.hassan@vitas.iq", initials: "AH" },
  { id: "tm-omar", fullName: "Omar Farouk", role: "support_agent", email: "omar.farouk@vitas.iq", initials: "OF" },
  { id: "tm-lina", fullName: "Lina Karimi", role: "support_agent", email: "lina.karimi@vitas.iq", initials: "LK" },
];

function isApiEnabled() {
  return isTenantApiReady();
}

export async function fetchTeamMembers(): Promise<TeamMemberOption[]> {
  if (!isApiConfigured()) {
    return MOCK_TEAM_MEMBERS;
  }

  const res = await apiFetch<{
    users: { id: string; fullName: string; role: string; email: string }[];
  }>("/users?limit=100&includeInactive=false");

  return (res.users ?? []).map((user) => ({
    id: String(user.id),
    fullName: user.fullName,
    role: user.role,
    email: user.email,
    initials: memberInitials(user.fullName),
  }));
}

export function useTeamMembersQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings.team({ limit: "100" }),
    queryFn: fetchTeamMembers,
    enabled: enabled && isApiEnabled(),
  });
}
