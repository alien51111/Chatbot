"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getApiErrorMessage } from "@/services/api/client";
import { connectSocket, disconnectSocket } from "@/services/socket/client";
import {
  forgotPasswordRequest,
  loginRequest,
  logoutRequest,
  resetPasswordRequest,
  setPasswordRequest,
  signupRequest,
} from "../services/authApi";
import { useAuthStore } from "../store/authStore";
import type {
  AuthMessageResponse,
  AuthSession,
  ForgotPasswordPayload,
  LoginCredentials,
  SignupCredentials,
  TokenPasswordPayload,
} from "../types/authTypes";

export function getErrorMessage(error: unknown, fallback: string) {
  return getApiErrorMessage(error, fallback);
}

export function useLoginMutation() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation({
    mutationFn: (credentials: LoginCredentials) => loginRequest(credentials),
    onSuccess: (session) => {
      setSession(session);
      connectSocket(session.accessToken);
      router.push("/dashboard");
    },
  });
}

export function useSignupMutation() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation({
    mutationFn: (credentials: SignupCredentials) => signupRequest(credentials),
    onSuccess: (result) => {
      if ("accessToken" in result && result.accessToken) {
        const session = result as AuthSession;
        setSession(session);
        connectSocket(session.accessToken);
        router.push("/dashboard");
      }
    },
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) => forgotPasswordRequest(payload),
  });
}

export function useSetPasswordMutation() {
  return useMutation({
    mutationFn: (payload: TokenPasswordPayload) => setPasswordRequest(payload),
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: (payload: TokenPasswordPayload) => resetPasswordRequest(payload),
  });
}

export function useLogout() {
  const router = useRouter();
  const clearSession = useAuthStore((state) => state.clearSession);
  const refreshToken = useAuthStore((state) => state.refreshToken);

  return async () => {
    try {
      await logoutRequest(refreshToken);
    } catch {
      /* still clear local session */
    }
    disconnectSocket();
    clearSession();
    router.push("/login");
  };
}

export type SignupMutationResult = AuthMessageResponse | AuthSession;
