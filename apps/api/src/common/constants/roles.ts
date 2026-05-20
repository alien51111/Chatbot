export const ROLES = {
  ADMIN: 'admin',
  SUPERVISOR: 'supervisor',
  AGENT: 'agent',
  SUPPORT: 'support',
  LOAN_OFFICER: 'loan_officer',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const QUEUE_NAMES = {
  INBOUND: 'inbound-messages',
  OUTBOUND: 'outbound-messages',
  AI: 'ai-processing',
} as const;
