"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";

export type IntegrationChannel = "whatsapp" | "facebook" | "instagram" | "website";

export type WorkspaceIntegration = {
  id: string | null;
  workspaceId: string;
  channel: IntegrationChannel;
  credentials: Record<string, string>;
  isConnected: boolean;
  connectedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type IntegrationsListResponse = {
  integrations: WorkspaceIntegration[];
};

export type IntegrationResponse = {
  integration: WorkspaceIntegration;
};

export type TestIntegrationResponse = {
  ok: boolean;
  integration: WorkspaceIntegration;
  details?: Record<string, unknown>;
};

function isApiEnabled() {
  return isTenantApiReady();
}

export async function fetchIntegrations(): Promise<IntegrationsListResponse> {
  return apiFetch<IntegrationsListResponse>("/integrations");
}

export async function saveIntegration(
  channel: IntegrationChannel,
  credentials: Record<string, string>,
): Promise<IntegrationResponse> {
  return apiFetch<IntegrationResponse>(`/integrations/${channel}`, {
    method: "POST",
    body: JSON.stringify({ credentials }),
  });
}

export async function testIntegration(
  channel: IntegrationChannel,
): Promise<TestIntegrationResponse> {
  return apiFetch<TestIntegrationResponse>(`/integrations/${channel}/test`, {
    method: "POST",
  });
}

export async function disconnectIntegration(
  channel: IntegrationChannel,
): Promise<IntegrationResponse> {
  return apiFetch<IntegrationResponse>(`/integrations/${channel}`, {
    method: "DELETE",
  });
}

export function useIntegrationsQuery() {
  return useQuery({
    queryKey: queryKeys.integrations.list(),
    queryFn: fetchIntegrations,
    enabled: isApiEnabled(),
  });
}

export function useSaveIntegrationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channel,
      credentials,
    }: {
      channel: IntegrationChannel;
      credentials: Record<string, string>;
    }) => saveIntegration(channel, credentials),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.integrations.all });
    },
  });
}

export function useTestIntegrationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (channel: IntegrationChannel) => testIntegration(channel),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.integrations.all });
    },
  });
}

export function useDisconnectIntegrationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (channel: IntegrationChannel) => disconnectIntegration(channel),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.integrations.all });
    },
  });
}

export function findIntegration(
  integrations: WorkspaceIntegration[] | undefined,
  channel: IntegrationChannel,
): WorkspaceIntegration | undefined {
  return integrations?.find((row) => row.channel === channel);
}

export function getWebhookUrl(channel: IntegrationChannel): string {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const host = apiBase ? apiBase.replace(/\/api\/v1\/?$/, "") : "https://your-domain.com";
  if (channel === "whatsapp") return `${host}/webhooks/whatsapp`;
  if (channel === "facebook" || channel === "instagram") return `${host}/webhooks/meta`;
  return `${host}/webhooks/website`;
}

export function generateVerifyToken(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export { isApiEnabled as isIntegrationsApiEnabled };
