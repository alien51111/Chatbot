import { apiFetch, getApiBaseUrl } from "@/services/api/client";
import type {
  FlowDocument,
  FlowGraphEdge,
  FlowGraphNode,
  GreetingMessage,
  SerializedFlowPayload,
} from "@/features/automated-flows/types/flowTypes";
import { formatEditedNow, serializeFlow } from "@/features/automated-flows/types/flowTypes";

export type ApiFlowRecord = {
  id: string;
  companyId: string;
  name: string;
  description: string;
  status: string;
  isActive: boolean;
  draftGraph: SerializedFlowPayload | null;
  platformGreeting: GreetingMessage;
  publishedVersionId: string | null;
  createdAt: string;
  updatedAt: string;
};

function isApiEnabled() {
  return Boolean(getApiBaseUrl());
}

function draftToDocument(flow: ApiFlowRecord, greeting: GreetingMessage): FlowDocument | null {
  const graph = flow.draftGraph;
  if (!graph?.nodes?.length) return null;

  return {
    id: flow.id,
    name: graph.flowName || flow.name,
    description: flow.description,
    active: graph.isActive ?? flow.isActive,
    lastEdited: formatEditedNow(),
    greeting: graph.greeting ?? greeting,
    nodes: graph.nodes as unknown as FlowGraphNode[],
    edges: graph.edges as unknown as FlowGraphEdge[],
  };
}

export async function fetchFlows(): Promise<{ flows: ApiFlowRecord[]; greeting: GreetingMessage }> {
  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  const res = await apiFetch<{ flows: ApiFlowRecord[] }>("/automation/flows");
  const greeting =
    res.flows.find((f) => f.platformGreeting?.enabled)?.platformGreeting ??
    res.flows[0]?.platformGreeting ??
    { enabled: false, text: "" };

  return { flows: res.flows, greeting };
}

export async function createFlow(name: string): Promise<ApiFlowRecord> {
  const res = await apiFetch<{ flow: ApiFlowRecord }>("/automation/flows", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  return res.flow;
}

export async function saveFlowDraft(
  flowId: string,
  payload: SerializedFlowPayload,
): Promise<{ flow: ApiFlowRecord; validation: { valid: boolean; errors: { message: string }[] } }> {
  return apiFetch(`/automation/flows/${flowId}/draft`, {
    method: "PATCH",
    body: JSON.stringify({ graph: payload }),
  });
}

export async function publishFlow(flowId: string) {
  return apiFetch(`/automation/flows/${flowId}/publish`, { method: "POST" });
}

export function documentToPayload(
  doc: FlowDocument,
  greeting: GreetingMessage,
): SerializedFlowPayload {
  return serializeFlow(doc.id, doc.name, doc.active, greeting, doc.nodes, doc.edges);
}

export function apiFlowToDocument(flow: ApiFlowRecord, greeting: GreetingMessage): FlowDocument | null {
  return draftToDocument(flow, greeting);
}

export { isApiEnabled as isFlowsApiEnabled };
