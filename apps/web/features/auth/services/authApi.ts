import { ApiError, getApiBaseUrl, messageFromBody } from "@/services/api/client";
import type {
  AuthMessageResponse,
  AuthSession,
  AuthUser,
  ForgotPasswordPayload,
  LoginCredentials,
  SignupCredentials,
  TokenPasswordPayload,
} from "../types/authTypes";

const DEV_DELAY_MS = 600;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function devRoleFromEmail(email: string): string {
  const value = email.toLowerCase();
  if (value.includes("admin")) return "admin";
  if (value.includes("loan") || value.includes("officer")) return "loan_officer";
  if (value.includes("support")) return "support";
  return "support";
}

function devUserIdFromEmail(email: string, role: string): string {
  const value = email.toLowerCase();
  if (value.includes("noor") || value === "noor.saadi@vitas.iq") return "m1";
  if (value.includes("ahmed") || value === "ahmed.hassan@vitas.iq") return "m2";
  if (value.includes("sara") || value === "sara.ali@vitas.iq") return "m3";
  if (role === "admin") return "m1";
  if (role === "loan_officer") return "m2";
  if (role === "support") return "m3";
  return "dev-user";
}

function isDevAuthFallbackEnabled() {
  if (getApiBaseUrl()) return false;
  return process.env.NEXT_PUBLIC_AUTH_DEV_FALLBACK === "true";
}

function normalizeUser(raw: Partial<AuthUser> & { id: string; email: string }): AuthUser {
  return {
    id: raw.id,
    email: raw.email,
    fullName: raw.fullName?.trim() || raw.email.split("@")[0] || "User",
    role: raw.role,
    region: raw.region ?? null,
    companyId: raw.companyId ?? null,
  };
}

function normalizeSession(raw: {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  refreshExpiresAt?: number;
  user: Partial<AuthUser> & { id: string; email: string };
}): AuthSession {
  const now = Math.floor(Date.now() / 1000);
  return {
    accessToken: raw.accessToken,
    refreshToken: raw.refreshToken ?? "",
    expiresAt: raw.expiresAt ?? now + 15 * 60,
    refreshExpiresAt: raw.refreshExpiresAt ?? now + 365 * 24 * 60 * 60,
    user: normalizeUser(raw.user),
  };
}

async function publicAuthFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError("Unable to reach the server.", 0);
  }

  if (!response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    throw new ApiError(
      messageFromBody(body, response.statusText || "Request failed"),
      response.status,
      body,
    );
  }

  return response.json() as Promise<T>;
}

export async function loginRequest(credentials: LoginCredentials): Promise<AuthSession> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (!credentials.email.trim() || credentials.password.length < 6) {
      throw new ApiError("Invalid email or password", 401);
    }
    const email = credentials.email.trim();
    const role = devRoleFromEmail(email);
    const now = Math.floor(Date.now() / 1000);
    return {
      accessToken: "dev-access-token",
      refreshToken: "dev-refresh-token",
      expiresAt: now + 15 * 60,
      refreshExpiresAt: now + 365 * 24 * 60 * 60,
      user: {
        id: devUserIdFromEmail(email, role),
        email,
        fullName: email.split("@")[0] ?? "User",
        role,
      },
    };
  }

  const response = await publicAuthFetch<AuthSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: credentials.email.trim(),
      password: credentials.password,
    }),
  });

  return normalizeSession(response);
}

export async function refreshSessionRequest(refreshToken: string): Promise<AuthSession> {
  if (isDevAuthFallbackEnabled()) {
    const { useAuthStore } = await import("../store/authStore");
    const state = useAuthStore.getState();
    const now = Math.floor(Date.now() / 1000);
    return {
      accessToken: "dev-access-token",
      refreshToken: "dev-refresh-token",
      expiresAt: now + 15 * 60,
      refreshExpiresAt: now + 365 * 24 * 60 * 60,
      user: state.user ?? {
        id: "dev-user",
        email: "dev@vitas.iq",
        fullName: "Dev User",
        role: "admin",
      },
    };
  }

  const response = await publicAuthFetch<AuthSession>("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });

  return normalizeSession(response);
}

export async function meRequest(): Promise<{ user: AuthUser }> {
  const { apiFetch } = await import("@/services/api/client");
  const response = await apiFetch<{ user: Partial<AuthUser> & { id: string; email: string } }>("/auth/me");
  return { user: normalizeUser(response.user) };
}

export async function logoutRequest(refreshToken?: string | null): Promise<void> {
  if (isDevAuthFallbackEnabled()) return;
  const { apiFetch } = await import("@/services/api/client");
  await apiFetch<{ success: boolean }>("/auth/logout", {
    method: "POST",
    body: JSON.stringify(refreshToken ? { refreshToken } : {}),
  });
}

export async function signupRequest(credentials: SignupCredentials): Promise<AuthMessageResponse | AuthSession> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (credentials.password.length < 8) {
      throw new ApiError("Password must be at least 8 characters", 400);
    }
    return { message: "Confirmation email sent" };
  }

  const response = await publicAuthFetch<AuthSession | AuthMessageResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email: credentials.email.trim(),
      password: credentials.password,
      fullName: credentials.fullName.trim(),
    }),
  });

  if ("accessToken" in response && response.accessToken) {
    return normalizeSession(response);
  }

  return response;
}

export async function forgotPasswordRequest(
  payload: ForgotPasswordPayload,
): Promise<AuthMessageResponse> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (!payload.email.trim()) {
      throw new ApiError("Email is required", 400);
    }
    return { message: "Password reset email sent" };
  }

  return publicAuthFetch<AuthMessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: payload.email.trim() }),
  });
}

export async function setPasswordRequest(
  payload: TokenPasswordPayload,
): Promise<AuthMessageResponse> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (!payload.token || payload.password.length < 8) {
      throw new ApiError("Invalid token or password", 400);
    }
    return { message: "Password set successfully" };
  }

  return publicAuthFetch<AuthMessageResponse>("/auth/set-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function resetPasswordRequest(
  payload: TokenPasswordPayload,
): Promise<AuthMessageResponse> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (!payload.token || payload.password.length < 8) {
      throw new ApiError("Invalid token or password", 400);
    }
    return { message: "Password reset successfully" };
  }

  return publicAuthFetch<AuthMessageResponse>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function ensureValidAccessSession(): Promise<AuthSession | null> {
  const { useAuthStore } = await import("../store/authStore");
  const state = useAuthStore.getState();

  if (!state.refreshToken || state.isRefreshTokenExpired()) {
    return null;
  }

  if (state.accessToken && !state.isAccessTokenExpired()) {
    return {
      accessToken: state.accessToken,
      refreshToken: state.refreshToken,
      expiresAt: state.expiresAt ?? 0,
      refreshExpiresAt: state.refreshExpiresAt ?? 0,
      user: state.user!,
    };
  }

  const session = await refreshSessionRequest(state.refreshToken);
  state.setSession(session);
  return session;
}
