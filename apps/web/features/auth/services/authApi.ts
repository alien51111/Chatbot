import { ApiError, apiFetch, getApiBaseUrl } from "@/services/api/client";
import type {
  AuthMessageResponse,
  AuthSession,
  ForgotPasswordPayload,
  LoginCredentials,
  SignupCredentials,
} from "../types/authTypes";

const DEV_DELAY_MS = 600;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isDevAuthFallbackEnabled() {
  return !getApiBaseUrl();
}

export async function loginRequest(credentials: LoginCredentials): Promise<AuthSession> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (!credentials.email.trim() || credentials.password.length < 6) {
      throw new ApiError("Invalid email or password", 401);
    }
    return {
      accessToken: "dev-access-token",
      user: {
        id: "dev-user",
        email: credentials.email.trim(),
        fullName: credentials.email.split("@")[0] ?? "User",
      },
    };
  }

  return apiFetch<AuthSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export async function signupRequest(credentials: SignupCredentials): Promise<AuthMessageResponse> {
  if (isDevAuthFallbackEnabled()) {
    await delay(DEV_DELAY_MS);
    if (credentials.password.length < 6) {
      throw new ApiError("Password must be at least 6 characters", 400);
    }
    return { message: "Confirmation email sent" };
  }

  return apiFetch<AuthMessageResponse>("/auth/signup", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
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

  return apiFetch<AuthMessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
