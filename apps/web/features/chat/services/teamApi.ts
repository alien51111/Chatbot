import { apiFetch, getApiBaseUrl } from "@/services/api/client";
import { memberInitials } from "@/lib/roleLabels";

export type TeamMemberOption = {
  id: string;
  fullName: string;
  role: string;
  email: string;
  initials: string;
};

export const MOCK_TEAM_MEMBERS: TeamMemberOption[] = [
  { id: "tm-sara", fullName: "Sara Ali", role: "support", email: "sara.ali@vitas.iq", initials: "SA" },
  { id: "tm-ahmed", fullName: "Ahmed Hassan", role: "loan_officer", email: "ahmed.hassan@vitas.iq", initials: "AH" },
  { id: "tm-omar", fullName: "Omar Farouk", role: "agent", email: "omar.farouk@vitas.iq", initials: "OF" },
  { id: "tm-lina", fullName: "Lina Karimi", role: "support", email: "lina.karimi@vitas.iq", initials: "LK" },
];

function isApiEnabled() {
  return Boolean(getApiBaseUrl());
}

export async function fetchTeamMembers(): Promise<TeamMemberOption[]> {
  if (!isApiEnabled()) {
    return MOCK_TEAM_MEMBERS;
  }

  const res = await apiFetch<{
    users: { id: string; fullName: string; role: string; email: string }[];
  }>("/users?limit=100");

  return (res.users ?? []).map((user) => ({
    id: String(user.id),
    fullName: user.fullName,
    role: user.role,
    email: user.email,
    initials: memberInitials(user.fullName),
  }));
}
