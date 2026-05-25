"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import type { NotificationNewPayload } from "@/services/socket/types";

export type ApiNotification = NotificationNewPayload;

export type NotificationsListResponse = {
  notifications: ApiNotification[];
  limit: number;
  offset: number;
};

function isApiEnabled() {
  return isTenantApiReady();
}

export async function fetchNotifications(limit = 50): Promise<NotificationsListResponse> {
  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<NotificationsListResponse>(`/notifications?limit=${limit}`);
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (!isApiEnabled()) return;

  await apiFetch(`/notifications/${notificationId}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  if (!isApiEnabled()) return;

  await apiFetch("/notifications/read-all", {
    method: "PATCH",
  });
}

export function useNotificationsQuery(limit = 50, enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications.list({ limit: String(limit) }),
    queryFn: () => fetchNotifications(limit),
    enabled: isApiEnabled() && enabled,
  });
}

export function useNotificationsPanelQuery(enabled: boolean, limit = 50) {
  return useQuery({
    queryKey: queryKeys.notifications.list({ limit: String(limit), panel: "1" }),
    queryFn: () => fetchNotifications(limit),
    enabled: isApiEnabled() && enabled,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export { isApiEnabled as isNotificationsApiEnabled };
