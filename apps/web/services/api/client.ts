/**
 * HTTP client for NestJS backend integration.
 */

import { getAuthToken, useAuthStore } from "@/features/auth/store/authStore";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export function isApiConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

export function getCompanyId(): string | null {
  if (typeof window === "undefined") return null;
  return useAuthStore.getState().user?.companyId ?? null;
}

/** True when the API is configured and the session includes a company context. */
export function isTenantApiReady(): boolean {
  if (!isApiConfigured()) return false;
  if (typeof window === "undefined") return false;
  return Boolean(getAuthToken() && getCompanyId());
}

/** @deprecated Prefer isTenantApiReady for query `enabled` checks. */
export function isApiEnabled(): boolean {
  return isTenantApiReady();
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function messageFromBody(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message) && message.length > 0) return message.map(String).join(", ");
  }
  return fallback;
}

export function getApiErrorMessage(error: unknown, fallback = "Request failed"): string {
  if (error instanceof ApiError) {
    const fromBody = messageFromBody(error.body, "");
    if (fromBody) return fromBody;
    if (error.message.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  const headers = new Headers(init?.headers);

  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }

  const token = typeof window !== "undefined" ? getAuthToken() : null;

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const companyId = typeof window !== "undefined" ? getCompanyId() : null;
  if (companyId && !headers.has("X-Company-Id")) {
    headers.set("X-Company-Id", companyId);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      getApiBaseUrl()
        ? "Unable to reach the server. Check that the API is running."
        : "API URL is not configured. Set NEXT_PUBLIC_API_BASE_URL.",
      0,
    );
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !headers.has("X-Auth-Retry")
    ) {
      const { ensureValidAccessSession } = await import("@/features/auth/services/authApi");
      const session = await ensureValidAccessSession();
      if (session?.accessToken) {
        headers.set("Authorization", `Bearer ${session.accessToken}`);
        headers.set("X-Auth-Retry", "1");
        response = await fetch(url, { ...init, headers });
      }
    }
  }

  if (!response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    throw new ApiError(messageFromBody(body, response.statusText || "Request failed"), response.status, body);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
