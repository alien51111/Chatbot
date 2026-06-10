"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { queryKeys } from "@/services/api/queryKeys";
import { assertMockWritesAllowed, getMockFlows, isMockDataEnabled } from "@/lib/mockData";
import type {
  FlowDocument,
  FlowGraphEdge,
  FlowGraphNode,
  GreetingMessage,
  SerializedFlowPayload,
} from "@/features/automated-flows/types/flowTypes";
import {
  DEFAULT_GREETING_TEXT,
  formatEditedNow,
  graphEdgesFromSerialized,
  graphNodesFromSerialized,
  rfNode,
  serializeFlow,
} from "@/features/automated-flows/types/flowTypes";

export type ApiFlowRecord = {
  id: string;
  companyId: string;
  name: string;
  description: string;
  status: string;
  isActive: boolean;
  priority: number;
  draftGraph: SerializedFlowPayload | null;
  platformGreeting: GreetingMessage;
  publishedVersionId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FlowsQueryResult = {
  flows: ApiFlowRecord[];
  greeting: GreetingMessage;
  documents: FlowDocument[];
};

export type UpdateFlowPayload = {
  name?: string;
  description?: string;
  isActive?: boolean;
  priority?: number;
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

function resolvePlatformGreeting(flows: ApiFlowRecord[]): GreetingMessage {
  return (
    flows.find((f) => f.platformGreeting?.enabled)?.platformGreeting ??
    flows[0]?.platformGreeting ?? { enabled: false, text: DEFAULT_GREETING_TEXT }
  );
}

function draftToDocument(flow: ApiFlowRecord, greeting: GreetingMessage): FlowDocument | null {
  const graph = flow.draftGraph;
  if (!graph?.nodes?.length) return null;

  return {
    id: flow.id,
    name: graph.flowName || flow.name,
    description: flow.description,
    /** DB column is the source of truth — draft graph may lag behind the toggle. */
    active: flow.isActive,
    priority: flow.priority ?? 0,
    lastEdited: formatEditedNow(),
    greeting: graph.greeting ?? greeting,
    nodes: graphNodesFromSerialized(graph.nodes),
    edges: graphEdgesFromSerialized(graph.edges),
  };
}

export function mapApiFlowToDocument(flow: ApiFlowRecord, greeting: GreetingMessage): FlowDocument {
  const fromDraft = draftToDocument(flow, greeting);
  if (fromDraft) return fromDraft;

  const trigger = rfNode("trigger", { x: 160, y: 96 });
  (trigger.data as { clientMessage?: string }).clientMessage = flow.name;

  return {
    id: flow.id,
    name: flow.name,
    description: flow.description || "Describe what this flow does for your team.",
    active: flow.isActive,
    priority: flow.priority ?? 0,
    lastEdited: formatEditedNow(),
    greeting: flow.platformGreeting ?? greeting,
    nodes: [trigger],
    edges: [],
  };
}

function buildFlowsQueryResult(apiFlows: ApiFlowRecord[]): FlowsQueryResult {
  const greeting = resolvePlatformGreeting(apiFlows);
  const documents = apiFlows.map((flow) => mapApiFlowToDocument(flow, greeting));
  return { flows: apiFlows, greeting, documents };
}

export async function fetchFlows(): Promise<FlowsQueryResult> {
  if (isMockDataEnabled()) {
    return buildFlowsQueryResult(getMockFlows());
  }

  if (!isApiEnabled()) {
    return buildFlowsQueryResult([]);
  }

  const res = await apiFetch<{ flows: ApiFlowRecord[] }>("/automation/flows");
  return buildFlowsQueryResult(res.flows ?? []);
}

export async function createFlow(name: string): Promise<ApiFlowRecord> {
  assertMockWritesAllowed();

  const res = await apiFetch<{ flow: ApiFlowRecord }>("/automation/flows", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  return res.flow;
}

export async function updateFlow(flowId: string, payload: UpdateFlowPayload): Promise<ApiFlowRecord> {
  assertMockWritesAllowed();

  const res = await apiFetch<{ flow: ApiFlowRecord }>(`/automation/flows/${flowId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.flow;
}

export async function deleteFlow(flowId: string): Promise<{ deleted: boolean; flowId: string }> {
  assertMockWritesAllowed();
  return apiFetch(`/automation/flows/${flowId}`, { method: "DELETE" });
}

export async function saveFlowDraft(
  flowId: string,
  payload: SerializedFlowPayload,
): Promise<{ flow: ApiFlowRecord; validation: { valid: boolean; errors: { message: string }[] } }> {
  assertMockWritesAllowed();
  return apiFetch(`/automation/flows/${flowId}/draft`, {
    method: "PATCH",
    body: JSON.stringify({ graph: payload }),
  });
}

export async function publishFlow(flowId: string) {
  assertMockWritesAllowed();
  return apiFetch(`/automation/flows/${flowId}/publish`, { method: "POST" });
}

export function documentToPayload(
  doc: FlowDocument,
  greeting: GreetingMessage,
): SerializedFlowPayload {
  return serializeFlow(doc.id, doc.name, doc.active, greeting, doc.nodes, doc.edges);
}

/** @deprecated Use mapApiFlowToDocument */
export function apiFlowToDocument(flow: ApiFlowRecord, greeting: GreetingMessage): FlowDocument | null {
  const graph = flow.draftGraph;
  if (!graph?.nodes?.length) return null;
  return draftToDocument(flow, greeting);
}

export function useFlowsQuery() {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.flows.list(),
    queryFn: fetchFlows,
    enabled: apiEnabled,
  });
}

export function useCreateFlowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => createFlow(name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.flows.all });
    },
  });
}

export function useUpdateFlowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ flowId, payload }: { flowId: string; payload: UpdateFlowPayload }) =>
      updateFlow(flowId, payload),
    onSuccess: (flow) => {
      queryClient.setQueryData<FlowsQueryResult>(queryKeys.flows.list(), (current) => {
        if (!current) return current;
        const flows = current.flows.map((item) => (item.id === flow.id ? flow : item));
        return buildFlowsQueryResult(flows);
      });
    },
  });
}

export function useDeleteFlowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (flowId: string) => deleteFlow(flowId),
    onSuccess: (_result, flowId) => {
      queryClient.setQueryData<FlowsQueryResult>(queryKeys.flows.list(), (current) => {
        if (!current) return current;
        const flows = current.flows.filter((flow) => flow.id !== flowId);
        return buildFlowsQueryResult(flows);
      });
    },
  });
}

export function useSaveFlowDraftMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ flowId, payload }: { flowId: string; payload: SerializedFlowPayload }) =>
      saveFlowDraft(flowId, payload),
    onSuccess: (result) => {
      queryClient.setQueryData<FlowsQueryResult>(queryKeys.flows.list(), (current) => {
        if (!current) return current;
        const flows = current.flows.map((flow) =>
          flow.id === result.flow.id ? result.flow : flow,
        );
        return buildFlowsQueryResult(flows);
      });
    },
  });
}

export function usePublishFlowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (flowId: string) => publishFlow(flowId),
    onSuccess: (result) => {
      const publishedFlow = (result as { flow?: ApiFlowRecord }).flow;
      if (!publishedFlow) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.flows.all });
        return;
      }
      queryClient.setQueryData<FlowsQueryResult>(queryKeys.flows.list(), (current) => {
        if (!current) return current;
        const flows = current.flows.map((flow) =>
          flow.id === publishedFlow.id ? publishedFlow : flow,
        );
        return buildFlowsQueryResult(flows);
      });
    },
  });
}

export { isApiEnabled as isFlowsApiEnabled };
