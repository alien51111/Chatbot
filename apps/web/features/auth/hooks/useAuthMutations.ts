"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { connectSocket, disconnectSocket } from "@/services/socket/client";
import {
  forgotPasswordRequest,
  loginRequest,
  signupRequest,
} from "../services/authApi";
import { useAuthStore } from "../store/authStore";
import type {
  ForgotPasswordPayload,
  LoginCredentials,
  SignupCredentials,
} from "../types/authTypes";

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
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
  return useMutation({
    mutationFn: (credentials: SignupCredentials) => signupRequest(credentials),
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) => forgotPasswordRequest(payload),
  });
}

export function useLogout() {
  const router = useRouter();
  const clearSession = useAuthStore((state) => state.clearSession);

  return () => {
    disconnectSocket();
    clearSession();
    router.push("/login");
  };
}

export { getErrorMessage };
