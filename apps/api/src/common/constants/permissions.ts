import { UserRole, ROLES } from './roles';

export const PERMISSIONS = {
  COMPANIES_READ: 'companies:read',
  COMPANIES_WRITE: 'companies:write',
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  CHANNELS_READ: 'channels:read',
  CHANNELS_WRITE: 'channels:write',
  CHANNELS_CONNECT: 'channels:connect',
  CONVERSATIONS_READ: 'conversations:read',
  CONVERSATIONS_WRITE: 'conversations:write',
  CONVERSATIONS_ASSIGN: 'conversations:assign',
  CONVERSATIONS_TRANSFER: 'conversations:transfer',
  MESSAGES_READ: 'messages:read',
  MESSAGES_WRITE: 'messages:write',
  CONTACTS_READ: 'contacts:read',
  CONTACTS_WRITE: 'contacts:write',
  AUTOMATION_READ: 'automation:read',
  AUTOMATION_WRITE: 'automation:write',
  AI_READ: 'ai:read',
  AI_WRITE: 'ai:write',
  NOTIFICATIONS_READ: 'notifications:read',
  ANALYTICS_READ: 'analytics:read',
  TEMPLATES_READ: 'templates:read',
  TEMPLATES_WRITE: 'templates:write',
  UPLOADS_WRITE: 'uploads:write',
  NOTES_READ: 'notes:read',
  NOTES_WRITE: 'notes:write',
  LEADS_READ: 'leads:read',
  LEADS_WRITE: 'leads:write',
  TICKETS_READ: 'tickets:read',
  TICKETS_WRITE: 'tickets:write',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.SUPPORT_AGENT]: [
    PERMISSIONS.CONVERSATIONS_READ,
    PERMISSIONS.CONVERSATIONS_WRITE,
    PERMISSIONS.MESSAGES_READ,
    PERMISSIONS.MESSAGES_WRITE,
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.TEMPLATES_READ,
    PERMISSIONS.UPLOADS_WRITE,
    PERMISSIONS.NOTES_READ,
    PERMISSIONS.NOTES_WRITE,
    PERMISSIONS.TICKETS_READ,
    PERMISSIONS.TICKETS_WRITE,
    PERMISSIONS.NOTIFICATIONS_READ,
  ],
  [ROLES.LOAN_OFFICER]: [
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.LEADS_WRITE,
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
  ],
};

export function roleHasPermission(role: UserRole, permission: Permission): boolean {
  if (role === ROLES.ADMIN) return true;
  const grants = ROLE_PERMISSIONS[role] as Permission[];
  return grants.includes(permission);
}
