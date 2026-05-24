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

export interface AiBehaviorSettings {
  tone: boolean;
  sources: boolean;
  escalate: boolean;
  history: boolean;
}

export interface AiSettings {
  hasApiKey: boolean;
  apiKeyMasked: string;
  model: string;
  temperature: number;
  maxTokens: number;
  enabled: boolean;
  behavior: AiBehaviorSettings;
}

export interface GeneralSettingsResponse {
  settings: GeneralSettings;
  companyId: string;
}

export interface NotificationPreferencesResponse {
  preferences: NotificationPreferences;
  companyId: string;
}

export interface AiSettingsResponse {
  settings: AiSettings;
  companyId: string;
}

export type UpdateGeneralSettingsPayload = Partial<
  Omit<GeneralSettings, "businessHours"> & { businessHours: BusinessHourDay[] }
> & { companyName?: string };

export type UpdateNotificationPreferencesPayload = Partial<NotificationPreferences>;

export interface UpdateAiSettingsPayload {
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  enabled?: boolean;
  behavior?: Partial<AiBehaviorSettings>;
}

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Baghdad", label: "Asia/Baghdad (GMT+3)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GMT+4)" },
  { value: "UTC", label: "UTC (GMT+0)" },
] as const;

export const AI_MODEL_OPTIONS = ["Gemini Pro", "Gemini Flash"] as const;

export const DEFAULT_BUSINESS_HOURS: BusinessHourDay[] = [
  { day: 0, on: false, start: "09:00", end: "17:00" },
  { day: 1, on: true, start: "09:00", end: "17:00" },
  { day: 2, on: true, start: "09:00", end: "17:00" },
  { day: 3, on: true, start: "09:00", end: "17:00" },
  { day: 4, on: true, start: "09:00", end: "17:00" },
  { day: 5, on: false, start: "09:00", end: "17:00" },
  { day: 6, on: false, start: "09:00", end: "17:00" },
];
