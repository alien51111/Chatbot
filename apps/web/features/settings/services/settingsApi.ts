import { apiFetch, getApiBaseUrl } from "@/services/api/client";
import { getMockGeneralSettings, isMockDataEnabled } from "@/lib/mockData";
import {
  DEFAULT_BUSINESS_HOURS,
  type GeneralSettingsResponse,
  type NotificationPreferencesResponse,
  type UpdateGeneralSettingsPayload,
  type UpdateNotificationPreferencesPayload,
} from "../types/settingsTypes";

const SETTINGS_STORAGE_KEY = "vitas-settings-fallback.v1";

function isApiEnabled() {
  if (isMockDataEnabled()) return false;
  return Boolean(getApiBaseUrl());
}

function readFallback<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[key] as T) ?? null;
  } catch {
    return null;
  }
}

function writeFallback(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    parsed[key] = value;
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage failures
  }
}

export async function fetchGeneralSettings(): Promise<GeneralSettingsResponse> {
  if (isMockDataEnabled()) {
    return getMockGeneralSettings();
  }

  if (!isApiEnabled()) {
    const cached = readFallback<GeneralSettingsResponse>("general");
    if (cached) return cached;
    throw new Error("API is not configured");
  }
  return apiFetch<GeneralSettingsResponse>("/settings/general");
}

export async function updateGeneralSettings(
  payload: UpdateGeneralSettingsPayload,
): Promise<GeneralSettingsResponse> {
  if (isMockDataEnabled()) {
    const current = getMockGeneralSettings();
    return {
      companyId: current.companyId,
      settings: {
        companyName: payload.companyName ?? current.settings.companyName,
        logoUrl: payload.logoUrl ?? current.settings.logoUrl,
        timezone: payload.timezone ?? current.settings.timezone,
        language: payload.language ?? current.settings.language,
        businessHours: payload.businessHours ?? current.settings.businessHours,
      },
    };
  }

  if (!isApiEnabled()) {
    const cached = readFallback<GeneralSettingsResponse>("general");
    const next: GeneralSettingsResponse = {
      companyId: cached?.companyId ?? "local",
      settings: {
        companyName: payload.companyName ?? cached?.settings.companyName ?? "Vitas",
        logoUrl: payload.logoUrl ?? cached?.settings.logoUrl ?? "",
        timezone: payload.timezone ?? cached?.settings.timezone ?? "Asia/Baghdad",
        language: payload.language ?? cached?.settings.language ?? "en",
        businessHours:
          payload.businessHours ?? cached?.settings.businessHours ?? DEFAULT_BUSINESS_HOURS,
      },
    };
    writeFallback("general", next);
    return next;
  }

  return apiFetch<GeneralSettingsResponse>("/settings/general", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferencesResponse> {
  if (isMockDataEnabled()) {
    return {
      companyId: getMockGeneralSettings().companyId,
      preferences: {
        emailLeads: true,
        emailEscalation: true,
        emailDailySummary: true,
        emailWeeklyDigest: false,
      },
    };
  }

  if (!isApiEnabled()) {
    const cached = readFallback<NotificationPreferencesResponse>("notifications");
    if (cached) return cached;
    return {
      companyId: "local",
      preferences: {
        emailLeads: true,
        emailEscalation: true,
        emailDailySummary: true,
        emailWeeklyDigest: false,
      },
    };
  }
  return apiFetch<NotificationPreferencesResponse>("/settings/notifications");
}

export async function updateNotificationPreferences(
  payload: UpdateNotificationPreferencesPayload,
): Promise<NotificationPreferencesResponse> {
  if (isMockDataEnabled()) {
    const current = await fetchNotificationPreferences();
    return {
      companyId: current.companyId,
      preferences: { ...current.preferences, ...payload },
    };
  }

  if (!isApiEnabled()) {
    const current = await fetchNotificationPreferences();
    const next: NotificationPreferencesResponse = {
      companyId: current.companyId,
      preferences: { ...current.preferences, ...payload },
    };
    writeFallback("notifications", next);
    return next;
  }

  return apiFetch<NotificationPreferencesResponse>("/settings/notifications", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
