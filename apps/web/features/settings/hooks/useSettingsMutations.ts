"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import {
  fetchAiSettings,
  fetchGeneralSettings,
  fetchNotificationPreferences,
  updateAiSettings,
  updateGeneralSettings,
  updateNotificationPreferences,
} from "../services/settingsApi";
import type {
  UpdateAiSettingsPayload,
  UpdateGeneralSettingsPayload,
  UpdateNotificationPreferencesPayload,
} from "../types/settingsTypes";

export function useGeneralSettingsQuery() {
  return useQuery({
    queryKey: queryKeys.settings.general,
    queryFn: fetchGeneralSettings,
    enabled: isTenantApiReady(),
  });
}

export function useUpdateGeneralSettingsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateGeneralSettingsPayload) => updateGeneralSettings(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.settings.general, data);
    },
  });
}

export function useNotificationPreferencesQuery() {
  return useQuery({
    queryKey: queryKeys.settings.notifications,
    queryFn: fetchNotificationPreferences,
    enabled: isTenantApiReady(),
  });
}

export function useUpdateNotificationPreferencesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateNotificationPreferencesPayload) =>
      updateNotificationPreferences(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.settings.notifications, data);
    },
  });
}

export function useAiSettingsQuery() {
  return useQuery({
    queryKey: queryKeys.settings.ai,
    queryFn: fetchAiSettings,
    enabled: isTenantApiReady(),
  });
}

export function useUpdateAiSettingsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateAiSettingsPayload) => updateAiSettings(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.settings.ai, data);
    },
  });
}
