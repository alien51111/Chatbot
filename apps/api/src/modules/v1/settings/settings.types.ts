export interface BusinessHourDay {
  day: number;
  on: boolean;
  start: string;
  end: string;
}

export interface GeneralSettingsData {
  companyName: string;
  logoUrl: string;
  timezone: string;
  language: string;
  businessHours: BusinessHourDay[];
}

export interface NotificationPreferencesData {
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

export interface AiSettingsData {
  hasApiKey: boolean;
  apiKeyMasked: string;
  model: string;
  temperature: number;
  maxTokens: number;
  enabled: boolean;
  behavior: AiBehaviorSettings;
}

export const DEFAULT_TIMEZONE = 'Asia/Baghdad';
export const DEFAULT_LANGUAGE = 'en';

export const DEFAULT_BUSINESS_HOURS: BusinessHourDay[] = [
  { day: 0, on: false, start: '09:00', end: '17:00' },
  { day: 1, on: false, start: '09:00', end: '17:00' },
  { day: 2, on: false, start: '09:00', end: '17:00' },
  { day: 3, on: false, start: '09:00', end: '17:00' },
  { day: 4, on: false, start: '09:00', end: '17:00' },
  { day: 5, on: false, start: '09:00', end: '17:00' },
  { day: 6, on: false, start: '09:00', end: '17:00' },
];

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferencesData = {
  emailLeads: true,
  emailEscalation: true,
  emailDailySummary: true,
  emailWeeklyDigest: false,
};

export const DEFAULT_AI_BEHAVIOR: AiBehaviorSettings = {
  tone: true,
  sources: true,
  escalate: true,
  history: false,
};

export const AI_MODEL_LABELS: Record<string, string> = {
  'gemini-pro': 'Gemini Pro',
  'gemini-2.5-pro': 'Gemini Pro',
  'gemini-1.5-pro': 'Gemini Pro',
  'gemini-2.0-flash': 'Gemini Flash',
  'gemini-2.5-flash': 'Gemini Flash',
};

export function modelLabelToId(label: string): string {
  if (label === 'Gemini Flash') return 'gemini-2.5-flash';
  return 'gemini-2.5-pro';
}

export function modelIdToLabel(id: string): string {
  return AI_MODEL_LABELS[id] ?? 'Gemini Pro';
}
