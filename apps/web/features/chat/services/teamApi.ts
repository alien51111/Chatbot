"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { memberInitials } from "@/lib/roleLabels";
import { getMockTeamMemberOptions, isMockDataEnabled } from "@/lib/mockData";

export type TeamMemberOption = {
  id: string;
  fullName: string;
  role: string;
  email: string;
  initials: string;
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

export async function fetchTeamMembers(): Promise<TeamMemberOption[]> {
  if (isMockDataEnabled()) {
    return getMockTeamMemberOptions();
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
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.settings.team({ limit: "100" }),
    queryFn: fetchTeamMembers,
    enabled: enabled && apiEnabled,
  });
}
