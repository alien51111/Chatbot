"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { assertMockWritesAllowed, getMockChannels, isMockDataEnabled } from "@/lib/mockData";

export type ChannelConnection = {
  id: string;
  companyId: string;
  channel: string;
  displayName: string;
  status: string;
  externalId: string | null;
  settings: Record<string, unknown>;
  lastSyncAt: string | null;
  connectedAt: string | null;
  disconnectedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ChannelsListResponse = {
  channels: ChannelConnection[];
};

export type ChannelResponse = {
  channel: ChannelConnection;
};

export type ConnectChannelPayload = {
  channel: string;
  displayName?: string;
  credentials?: Record<string, unknown>;
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

export async function fetchChannels(): Promise<ChannelsListResponse> {
  if (isMockDataEnabled()) {
    return { channels: getMockChannels() };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ChannelsListResponse>("/channels");
}

export async function connectChannel(payload: ConnectChannelPayload): Promise<ChannelResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ChannelResponse>("/channels/connect", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function disconnectChannel(channelId: string): Promise<ChannelResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ChannelResponse>(`/channels/${channelId}/disconnect`, {
    method: "POST",
  });
}

export function useChannelsQuery() {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.channels.list(),
    queryFn: fetchChannels,
    enabled: apiEnabled,
  });
}

export function useConnectChannelMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ConnectChannelPayload) => connectChannel(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.channels.all });
    },
  });
}

export function useDisconnectChannelMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (channelId: string) => disconnectChannel(channelId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.channels.all });
    },
  });
}

export function isChannelConnected(
  channels: ChannelConnection[] | undefined,
  channelType: string,
): boolean {
  return (
    channels?.some(
      (row) =>
        row.channel === channelType &&
        (row.status === "connected" || row.status === "syncing" || row.status === "connecting"),
    ) ?? false
  );
}

export function findChannelByType(
  channels: ChannelConnection[] | undefined,
  channelType: string,
): ChannelConnection | undefined {
  return channels?.find((row) => row.channel === channelType);
}

export { isApiEnabled as isChannelsApiEnabled };
