"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import {
  assertMockWritesAllowed,
  findMockKnowledgeDataset,
  getMockKnowledgeDatasets,
  isMockDataEnabled,
  mockKnowledgePreviewReply,
} from "@/lib/mockData";
import type {
  KnowledgeContentType,
  KnowledgeDataFormat,
  KnowledgeDataset,
  KnowledgeUploadedFile,
} from "./knowledgeBase";

export type KnowledgeDatasetRecord = KnowledgeDataset;

export type KnowledgeDatasetsResponse = {
  datasets: KnowledgeDatasetRecord[];
};

export type KnowledgeDatasetResponse = {
  dataset: KnowledgeDatasetRecord;
};

export type CreateKnowledgeDatasetPayload = {
  name: string;
  contentType: KnowledgeContentType;
  dataFormat: KnowledgeDataFormat;
  freeTextContent?: string;
  enabled?: boolean;
};

export type UpdateKnowledgeDatasetPayload = Partial<{
  name: string;
  contentType: KnowledgeContentType;
  dataFormat: KnowledgeDataFormat;
  freeTextContent: string;
  enabled: boolean;
  files: KnowledgeUploadedFile[];
}>;

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

export async function fetchKnowledgeDatasets(): Promise<KnowledgeDatasetsResponse> {
  if (isMockDataEnabled()) {
    return { datasets: getMockKnowledgeDatasets() };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<KnowledgeDatasetsResponse>("/ai/knowledge/datasets");
}

export async function fetchKnowledgeDataset(datasetId: string): Promise<KnowledgeDatasetResponse> {
  if (isMockDataEnabled()) {
    const dataset = findMockKnowledgeDataset(datasetId);
    if (!dataset) throw new Error("Dataset not found in demo data");
    return { dataset };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<KnowledgeDatasetResponse>(`/ai/knowledge/datasets/${datasetId}`);
}

export async function createKnowledgeDataset(
  payload: CreateKnowledgeDatasetPayload,
): Promise<KnowledgeDatasetResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<KnowledgeDatasetResponse>("/ai/knowledge/datasets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateKnowledgeDataset(
  datasetId: string,
  payload: UpdateKnowledgeDatasetPayload,
): Promise<KnowledgeDatasetResponse> {
  if (isMockDataEnabled()) {
    const dataset = findMockKnowledgeDataset(datasetId);
    if (!dataset) throw new Error("Dataset not found in demo data");
    return {
      dataset: {
        ...dataset,
        ...payload,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<KnowledgeDatasetResponse>(`/ai/knowledge/datasets/${datasetId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteKnowledgeDataset(datasetId: string): Promise<void> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  await apiFetch<void>(`/ai/knowledge/datasets/${datasetId}`, {
    method: "DELETE",
  });
}

export async function duplicateKnowledgeDataset(datasetId: string): Promise<KnowledgeDatasetResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<KnowledgeDatasetResponse>(`/ai/knowledge/datasets/${datasetId}/duplicate`, {
    method: "POST",
  });
}

export type KnowledgePreviewHistoryItem = {
  role: "user" | "assistant";
  text: string;
};

export type PreviewKnowledgeReplyPayload = {
  message: string;
  datasetId?: string;
  dataset?: UpdateKnowledgeDatasetPayload;
  history?: KnowledgePreviewHistoryItem[];
};

export type PreviewKnowledgeReplyResponse = {
  reply: string;
  needsAiReview: boolean;
  knowledgeUsed: boolean;
};

export async function previewKnowledgeReply(
  payload: PreviewKnowledgeReplyPayload,
): Promise<PreviewKnowledgeReplyResponse> {
  if (isMockDataEnabled()) {
    return {
      reply: mockKnowledgePreviewReply(payload.message),
      needsAiReview: false,
      knowledgeUsed: true,
    };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<PreviewKnowledgeReplyResponse>("/ai/knowledge/preview", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function useKnowledgeDatasetsQuery() {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.knowledge.datasets(),
    queryFn: fetchKnowledgeDatasets,
    enabled: apiEnabled,
  });
}

export function useKnowledgeDatasetQuery(datasetId: string | null | undefined) {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.knowledge.dataset(datasetId ?? ""),
    queryFn: () => fetchKnowledgeDataset(datasetId!),
    enabled: apiEnabled && Boolean(datasetId),
  });
}

export function useCreateKnowledgeDatasetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateKnowledgeDatasetPayload) => createKnowledgeDataset(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.knowledge.datasets() });
    },
  });
}

export function useUpdateKnowledgeDatasetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      datasetId,
      payload,
    }: {
      datasetId: string;
      payload: UpdateKnowledgeDatasetPayload;
    }) => updateKnowledgeDataset(datasetId, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.knowledge.datasets() });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.knowledge.dataset(variables.datasetId),
      });
    },
  });
}

export function useDeleteKnowledgeDatasetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (datasetId: string) => deleteKnowledgeDataset(datasetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.knowledge.datasets() });
    },
  });
}

export function useDuplicateKnowledgeDatasetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (datasetId: string) => duplicateKnowledgeDataset(datasetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.knowledge.datasets() });
    },
  });
}

export { isApiEnabled as isKnowledgeBaseApiEnabled };
