export interface BusinessHourDay {
  day: number;
  on: boolean;
  start: string;
  end: string;
}

export interface GeneralSettings {
  companyName: string;
  logoUrl: string;
  timezone: string;
  language: string;
  businessHours: BusinessHourDay[];
}

export interface NotificationPreferences {
  emailLeads: boolean;
  emailEscalation: boolean;
  emailDailySummary: boolean;
  emailWeeklyDigest: boolean;
}

export interface GeneralSettingsResponse {
  settings: GeneralSettings;
  companyId: string;
}

export interface NotificationPreferencesResponse {
  preferences: NotificationPreferences;
  companyId: string;
}

export type UpdateGeneralSettingsPayload = Partial<
  Omit<GeneralSettings, "businessHours"> & { businessHours: BusinessHourDay[] }
> & { companyName?: string };

export type UpdateNotificationPreferencesPayload = Partial<NotificationPreferences>;

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Baghdad", label: "Asia/Baghdad (GMT+3)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GMT+4)" },
  { value: "UTC", label: "UTC (GMT+0)" },
] as const;

export const DEFAULT_BUSINESS_HOURS: BusinessHourDay[] = [
  { day: 0, on: false, start: "09:00", end: "17:00" },
  { day: 1, on: false, start: "09:00", end: "17:00" },
  { day: 2, on: false, start: "09:00", end: "17:00" },
  { day: 3, on: false, start: "09:00", end: "17:00" },
  { day: 4, on: false, start: "09:00", end: "17:00" },
  { day: 5, on: false, start: "09:00", end: "17:00" },
  { day: 6, on: false, start: "09:00", end: "17:00" },
];
