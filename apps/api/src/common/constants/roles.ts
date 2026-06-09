export const ROLES = {
  ADMIN: 'admin',
  SUPPORT_AGENT: 'support_agent',
  LOAN_OFFICER: 'loan_officer',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

/** Map legacy DB/JWT role slugs to the current three-role model. */
export function normalizeUserRole(role: string | null | undefined): UserRole {
  if (!role) return ROLES.SUPPORT_AGENT;
  if (role === ROLES.ADMIN) return ROLES.ADMIN;
  if (role === ROLES.SUPPORT_AGENT) return ROLES.SUPPORT_AGENT;
  if (role === ROLES.LOAN_OFFICER) return ROLES.LOAN_OFFICER;
  if (role === 'supervisor') return ROLES.ADMIN;
  if (role === 'agent' || role === 'support' || role === 'customer_support') {
    return ROLES.SUPPORT_AGENT;
  }
  return role as UserRole;
}

export function isSupportAgentRole(role: string | null | undefined): boolean {
  return normalizeUserRole(role) === ROLES.SUPPORT_AGENT;
}

export const QUEUE_NAMES = {
  INBOUND: 'inbound-messages',
  OUTBOUND: 'outbound-messages',
  AI: 'ai-processing',
} as const;
