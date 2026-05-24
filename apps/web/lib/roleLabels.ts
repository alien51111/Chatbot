const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  supervisor: "Supervisor",
  agent: "Agent",
  support: "Customer Support",
  loan_officer: "Loan Officer",
  customer_support: "Customer Support",
};

export function formatRoleLabel(role: string | undefined | null): string {
  if (!role) return "Team member";
  return ROLE_LABELS[role] ?? role.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function memberInitials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
