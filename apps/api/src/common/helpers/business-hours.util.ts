import {
  BusinessHourDay,
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_TIMEZONE,
} from '../../modules/v1/settings/settings.types';

const WEEKDAY_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getDayIndexInTimezone(date: Date, timeZone: string): number {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  }).format(date);
  return WEEKDAY_TO_INDEX[weekday] ?? date.getUTCDay();
}

function getMinutesInTimezone(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

function parseClockToMinutes(clock: string): number {
  const [hours, minutes] = clock.split(':').map((value) => Number(value));
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function formatClockInTimezone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function isWithinBusinessHours(
  businessHours: BusinessHourDay[],
  timeZone: string,
  at: Date = new Date(),
): boolean {
  const dayIndex = getDayIndexInTimezone(at, timeZone);
  const schedule = businessHours.find((row) => row.day === dayIndex);
  if (!schedule?.on) return false;

  const nowMinutes = getMinutesInTimezone(at, timeZone);
  const startMinutes = parseClockToMinutes(schedule.start);
  const endMinutes = parseClockToMinutes(schedule.end);

  if (endMinutes <= startMinutes) {
    return nowMinutes >= startMinutes || nowMinutes < endMinutes;
  }

  return nowMinutes >= startMinutes && nowMinutes < endMinutes;
}

export function getNextBusinessOpenAt(
  businessHours: BusinessHourDay[],
  timeZone: string,
  at: Date = new Date(),
): { dayIndex: number; start: string } | null {
  const startMinutes = getMinutesInTimezone(at, timeZone);
  const currentDay = getDayIndexInTimezone(at, timeZone);

  for (let offset = 0; offset < 8; offset += 1) {
    const dayIndex = (currentDay + offset) % 7;
    const schedule = businessHours.find((row) => row.day === dayIndex);
    if (!schedule?.on) continue;

    const openMinutes = parseClockToMinutes(schedule.start);
    if (offset === 0 && startMinutes < openMinutes) {
      return { dayIndex, start: schedule.start };
    }
    if (offset > 0) {
      return { dayIndex, start: schedule.start };
    }
  }

  return null;
}

export function formatNextOpenLabel(
  businessHours: BusinessHourDay[],
  timeZone: string,
  at: Date = new Date(),
): string {
  const next = getNextBusinessOpenAt(businessHours, timeZone, at);
  if (!next) return 'our next business day';

  const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(
    new Date(Date.UTC(2024, 0, 7 + next.dayIndex)),
  );

  return `${dayName} at ${next.start}`;
}

export function buildBusinessHoursAiContext(params: {
  companyName: string;
  timezone: string;
  language: string;
  businessHours: BusinessHourDay[];
  at?: Date;
}): {
  isOpen: boolean;
  localTimeLabel: string;
  nextOpenLabel: string;
  instruction: string;
} {
  const at = params.at ?? new Date();
  const timezone = params.timezone || DEFAULT_TIMEZONE;
  const businessHours = params.businessHours?.length
    ? params.businessHours
    : DEFAULT_BUSINESS_HOURS;
  const isOpen = isWithinBusinessHours(businessHours, timezone, at);
  const localTimeLabel = formatClockInTimezone(at, timezone);
  const nextOpenLabel = formatNextOpenLabel(businessHours, timezone, at);
  const preferredLanguage = params.language === 'ar' ? 'Arabic' : 'English';

  const statusLine = isOpen
    ? 'The team is currently within business hours. You may offer to connect the customer with a human agent when appropriate.'
    : `The team is currently OUTSIDE business hours (closed). Do not promise an immediate human response. Tell the customer the office is closed and that the team will respond ${nextOpenLabel}. Queue the request instead of routing to a live agent.`;

  const instruction = [
    `Company name: ${params.companyName}`,
    `Company timezone: ${timezone}`,
    `Current local company time: ${localTimeLabel}`,
    `Preferred workspace language: ${preferredLanguage}`,
    `Business hours status: ${isOpen ? 'OPEN' : 'CLOSED'}`,
    statusLine,
  ].join('\n');

  return { isOpen, localTimeLabel, nextOpenLabel, instruction };
}
