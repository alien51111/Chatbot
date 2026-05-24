"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import type { AuthUser } from "@/features/auth/types/authTypes";

export type ProfileResponse = {
  user: AuthUser;
};

export type UpdateProfilePayload = {
  fullName: string;
  email: string;
};

export type UpdatePasswordPayload = {
  currentPassword: string;
  newPassword: string;
};

export type PersonalMessageResponse = {
  message: string;
};

function isApiEnabled() {
  return isTenantApiReady();
}

export async function updateProfile(payload: UpdateProfilePayload): Promise<ProfileResponse> {
  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ProfileResponse>("/auth/profile", {
    method: "PATCH",
    body: JSON.stringify({
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
    }),
  });
}

export async function updatePassword(
  payload: UpdatePasswordPayload,
): Promise<PersonalMessageResponse> {
  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<PersonalMessageResponse>("/auth/password", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => updateProfile(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.personal.profile });
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() });
    },
  });
}

export function useUpdatePasswordMutation() {
  return useMutation({
    mutationFn: (payload: UpdatePasswordPayload) => updatePassword(payload),
  });
}

export { isApiEnabled as isPersonalApiEnabled };
