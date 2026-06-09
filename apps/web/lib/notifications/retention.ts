export const NOTIFICATION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function notificationCutoffDate(): Date {
  return new Date(Date.now() - NOTIFICATION_RETENTION_MS);
}

export function isNotificationWithinRetention(createdAt: string): boolean {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return created >= notificationCutoffDate().getTime();
}
