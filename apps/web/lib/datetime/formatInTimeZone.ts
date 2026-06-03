const DEFAULT_WORKSPACE_TIMEZONE = "Asia/Baghdad";

export function getDefaultWorkspaceTimezone(): string {
  return DEFAULT_WORKSPACE_TIMEZONE;
}

export function formatTimeInTimeZone(
  iso: string | null | undefined,
  timeZone: string = DEFAULT_WORKSPACE_TIMEZONE,
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeTimeInTimeZone(
  iso: string | null | undefined,
  timeZone: string = DEFAULT_WORKSPACE_TIMEZONE,
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;

  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    month: "short",
    day: "numeric",
  }).format(date);
}
