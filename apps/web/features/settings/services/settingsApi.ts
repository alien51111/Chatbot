import { apiFetch, getApiBaseUrl } from "@/services/api/client";
import type {
  AiSettingsResponse,
  GeneralSettingsResponse,
  NotificationPreferencesResponse,
  UpdateAiSettingsPayload,
  UpdateGeneralSettingsPayload,
  UpdateNotificationPreferencesPayload,
} from "../types/settingsTypes";

const SETTINGS_STORAGE_KEY = "vitas-settings-fallback.v1";

function isApiEnabled() {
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
          payload.businessHours ?? cached?.settings.businessHours ?? [],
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

export async function fetchAiSettings(): Promise<AiSettingsResponse> {
  if (!isApiEnabled()) {
    const cached = readFallback<AiSettingsResponse>("ai");
    if (cached) return cached;
    return {
      companyId: "local",
      settings: {
        hasApiKey: false,
        apiKeyMasked: "",
        model: "Gemini Pro",
        temperature: 0.7,
        maxTokens: 1024,
        enabled: false,
        behavior: {
          tone: true,
          sources: true,
          escalate: true,
          history: false,
        },
      },
    };
  }
  return apiFetch<AiSettingsResponse>("/settings/ai");
}

export async function updateAiSettings(
  payload: UpdateAiSettingsPayload,
): Promise<AiSettingsResponse> {
  if (!isApiEnabled()) {
    const current = await fetchAiSettings();
    const next: AiSettingsResponse = {
      companyId: current.companyId,
      settings: {
        ...current.settings,
        model: payload.model ?? current.settings.model,
        temperature: payload.temperature ?? current.settings.temperature,
        maxTokens: payload.maxTokens ?? current.settings.maxTokens,
        enabled: payload.enabled ?? current.settings.enabled,
        behavior: {
          ...current.settings.behavior,
          ...payload.behavior,
        },
        hasApiKey: payload.apiKey ? payload.apiKey.length > 0 : current.settings.hasApiKey,
        apiKeyMasked: payload.apiKey ? "••••••••••••" : current.settings.apiKeyMasked,
      },
    };
    writeFallback("ai", next);
    return next;
  }

  return apiFetch<AiSettingsResponse>("/settings/ai", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
