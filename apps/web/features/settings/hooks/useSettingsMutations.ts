"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { queryKeys } from "@/services/api/queryKeys";
import { fetchGeneralSettings, updateGeneralSettings } from "../services/settingsApi";
import type { UpdateGeneralSettingsPayload } from "../types/settingsTypes";

export function useGeneralSettingsQuery() {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.settings.general,
    queryFn: fetchGeneralSettings,
    enabled: apiEnabled,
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
