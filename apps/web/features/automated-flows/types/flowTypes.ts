import type { Edge, Node } from "@xyflow/react";

/** localStorage persistence key — full flow documents */
export const STORAGE_KEY = "vitas_flows";
export const LEGACY_STORAGE_KEY = "vitas-automated-flows-v1";
/** Platform-wide greeting — shared by all flows (not per-flow). */
export const GREETING_STORAGE_KEY = "vitas_flows_greeting";

export const DEFAULT_GREETING_TEXT =
  "مرحباً بك في Vitas! كيف يمكننا مساعدتك اليوم؟ / Welcome to Vitas! How can we help you today?";

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 11)}${Date.now().toString(36)}`;
}

export function formatEditedNow(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

export type FlowNodeKind =
  | "trigger"
  | "sendMessage"
  | "questionYesNo"
  | "questionFreeText"
  | "questionMultipleChoice"
  | "condition"
  | "end"
  | "endQualified"
  | "endNotQualified";

export type GreetingMessage = {
  enabled: boolean;
  text: string;
};

export function defaultGreetingMessage(): GreetingMessage {
  return { enabled: false, text: DEFAULT_GREETING_TEXT };
}

export function loadPlatformGreeting(): GreetingMessage | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(GREETING_STORAGE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as GreetingMessage;
    if (!o || typeof o !== "object") return null;
    return {
      enabled: Boolean(o.enabled),
      text: typeof o.text === "string" ? o.text : DEFAULT_GREETING_TEXT,
    };
  } catch {
    return null;
  }
}

export function savePlatformGreeting(greeting: GreetingMessage): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(GREETING_STORAGE_KEY, JSON.stringify(greeting));
  } catch {
    /* ignore quota */
  }
}

export type TriggerNodeData = {
  label: string;
  /** Message the client taps in the menu (alongside the greeting) to start this flow. */
  clientMessage: string;
  triggerType: "keyword" | "channel_open";
  keywords: string[];
  /** When set, channel_open only runs on these channels. Empty = all channels. */
  channels?: FlowTriggerChannel[];
};

export const FLOW_TRIGGER_CHANNELS = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
] as const;

export type FlowTriggerChannel = (typeof FLOW_TRIGGER_CHANNELS)[number]["id"];

/** True when text looks like an internal variable slug (not client-facing copy). */
export function looksLikeSlugifiedMessage(s: string): boolean {
  const t = s.trim();
  if (!t || /\s/.test(t)) return false;
  return /^[a-z0-9]+(_[a-z0-9]+)+$/i.test(t);
}

/** Turn legacy slugs such as apply_for_a_loan into Apply for a loan. */
export function humanizeSlugifiedMessage(s: string): string {
  const t = s.trim().replace(/_/g, " ");
  if (!t) return "";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function normalizeTriggerClientMessage(raw: string | undefined | null): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  return looksLikeSlugifiedMessage(trimmed) ? humanizeSlugifiedMessage(trimmed) : trimmed;
}

/** Client-visible label on the trigger chip / test panel start button. */
export function getTriggerClientMessage(nodes: FlowGraphNode[]): string {
  const trig = nodes.find((n) => n.type === "trigger");
  if (!trig) return "";
  const d = trig.data as TriggerNodeData;
  const fromClient = normalizeTriggerClientMessage(d.clientMessage);
  if (fromClient) return fromClient;
  const fromLabel = normalizeTriggerClientMessage(d.label);
  return fromLabel;
}

export type SendMessageNodeData = {
  label: string;
  message: string;
  messageType: "text" | "image" | "template";
};

export type QuestionYesNoNodeData = {
  label: string;
  questionText: string;
  variableName?: string;
  saveToProfile: boolean;
};

export type QuestionFreeTextNodeData = {
  label: string;
  questionText: string;
  variableName: string;
  /** When true, persisted to Qualifications profile at End (Qualified). */
  saveToProfile: boolean;
  validationType: "none" | "number" | "date" | "phone";
};

export type McChoice = { label: string; value: string };

export type QuestionMultipleChoiceNodeData = {
  label: string;
  questionText: string;
  variableName: string;
  /** When true, persisted to Qualifications profile at End (Qualified). */
  saveToProfile: boolean;
  choices: McChoice[];
};

export type ConditionNodeData = {
  label: string;
  qualifyThreshold: number | null;
};

export type EndNodeData = {
  label: string;
  /** Optional closing message sent to the client when the flow ends. */
  message: string;
};

export type EndQualifiedNodeData = {
  label: string;
  saveTo: "qualifications";
  /** Optional closing message sent to the client when the flow ends. */
  message: string;
};

export type EndNotQualifiedNodeData = {
  label: string;
  /** Optional closing message sent to the client when the flow ends. */
  message: string;
};

export type FlowAnyNodeData =
  | TriggerNodeData
  | SendMessageNodeData
  | QuestionYesNoNodeData
  | QuestionFreeTextNodeData
  | QuestionMultipleChoiceNodeData
  | ConditionNodeData
  | EndNodeData
  | EndQualifiedNodeData
  | EndNotQualifiedNodeData;

export type FlowGraphNode = Node<FlowAnyNodeData, FlowNodeKind>;
export type FlowGraphEdge = Edge;

export interface FlowDocument {
  id: string;
  name: string;
  description: string;
  active: boolean;
  /** Higher priority wins when multiple active flows match the same trigger. */
  priority: number;
  lastEdited: string;
  greeting: GreetingMessage;
  nodes: FlowGraphNode[];
  edges: FlowGraphEdge[];
}

export type SerializedNodeType =
  | "trigger"
  | "sendMessage"
  | "questionYesNo"
  | "questionFreeText"
  | "questionMultipleChoice"
  | "condition"
  | "end"
  | "endQualified"
  | "endNotQualified";

export type SerializedFlowPayload = {
  flowId: string;
  flowName: string;
  isActive: boolean;
  greeting: GreetingMessage;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
};

/** platformPayload is consumed by the backend API bridge — never send directly from the frontend. */
export type WhatsAppPayload =
  | { type: "text"; body: string }
  | { type: "interactive_buttons"; body: string; buttons: { id: string; title: string }[] }
  | { type: "interactive_list"; body: string; sections: { rows: { id: string; title: string }[] }[] };

export type MessengerPayload =
  | { type: "text"; text: string }
  | {
      type: "quick_replies";
      text: string;
      quick_replies: { content_type: "text"; title: string; payload: string }[];
    };

export type SerializedPlatformPayload = {
  whatsapp: WhatsAppPayload | null;
  messenger: MessengerPayload | null;
  instagram: MessengerPayload | null;
};

export type SerializedNode = {
  id: string;
  type: SerializedNodeType;
  label: string;
  /** Node-type-specific fields excluding `label` (label is duplicated at root for readability). */
  data: Record<string, unknown>;
  position: { x: number; y: number };
  platformPayload: SerializedPlatformPayload;
};

export type SerializedEdge = {
  id: string;
  source: string;
  sourceHandle: string | null;
  target: string;
  targetHandle: string | null;
};

/** Reverse of serializeFlow() — merges root label back into node.data for React Flow. */
export function graphNodesFromSerialized(nodes: SerializedNode[]): FlowGraphNode[] {
  return nodes.map((sn) => ({
    id: sn.id,
    type: sn.type as FlowNodeKind,
    position: { ...sn.position },
    data: {
      ...(sn.data as Record<string, unknown>),
      label: String(sn.label ?? (sn.data as { label?: string }).label ?? ""),
    } as FlowAnyNodeData,
  }));
}

export function graphEdgesFromSerialized(edges: SerializedEdge[]): FlowGraphEdge[] {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    targetHandle: e.targetHandle ?? undefined,
  }));
}

export type QualifiedQualificationPayload = {
  applicantId: string;
  flowId: string;
  timestamp: string;
  qualified: true;
  /** Full session answers — used internally for routing / evaluation. */
  answers: Record<string, string | boolean>;
  /** Subset persisted to Qualifications — only entries from question nodes with saveToProfile enabled. */
  profileFields: Record<string, unknown>;
  branchChosen: string | null;
  contactNumberShown: string | null;
};

export type NotQualifiedQualificationPayload = {
  applicantId: string;
  flowId: string;
  timestamp: string;
  qualified: false;
  answers: Record<string, string | boolean>;
};

export type QualificationPayload = QualifiedQualificationPayload | NotQualifiedQualificationPayload;

export function slugifyVariableFromLabel(source: string): string {
  const s = source
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return s || "variable";
}

const WA_TITLE_MAX = 20;

/** WhatsApp interactive titles max length */
export function truncateWhatsAppTitle(title: string): string {
  return title.trim().slice(0, WA_TITLE_MAX);
}

function resolveQuestionAnswerKey(
  d: { questionText?: string; variableName?: string },
  fallback: string,
): string {
  const explicit = String(d.variableName ?? "").trim();
  if (explicit) return slugifyVariableFromLabel(explicit);
  return slugifyVariableFromLabel(d.questionText ?? fallback);
}

export function questionYesNoAnswerKey(d: QuestionYesNoNodeData): string {
  return resolveQuestionAnswerKey(d, "yes_no");
}

export function questionFreeTextAnswerKey(d: QuestionFreeTextNodeData): string {
  return resolveQuestionAnswerKey(d, "free_text");
}

export function questionMcAnswerKey(d: QuestionMultipleChoiceNodeData): string {
  return resolveQuestionAnswerKey(d, "choice");
}

export type FreeTextValidationType = "none" | "number" | "date" | "phone";

export function isValidFreeTextAnswer(
  text: string,
  validationType: FreeTextValidationType | undefined,
): boolean {
  const value = text.trim();
  const type = validationType ?? "none";
  if (type === "none") return true;
  if (!value) return false;

  switch (type) {
    case "number":
      return /^-?\d+(?:[.,]\d+)?$/.test(value.replace(/,/g, ""));
    case "date":
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const d = new Date(`${value}T00:00:00`);
        return !Number.isNaN(d.getTime());
      }
      {
        const dmy = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
        if (!dmy) return false;
        const day = Number(dmy[1]);
        const month = Number(dmy[2]);
        const year = Number(dmy[3]);
        const d = new Date(year, month - 1, day);
        return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
      }
    case "phone": {
      const digits = value.replace(/\D/g, "");
      return digits.length >= 7 && digits.length <= 15;
    }
    default:
      return true;
  }
}

export function freeTextValidationMessage(validationType: FreeTextValidationType): string {
  switch (validationType) {
    case "number":
      return "Please enter a valid number.";
    case "date":
      return "Please enter a valid date (e.g. YYYY-MM-DD or DD/MM/YYYY).";
    case "phone":
      return "Please enter a valid phone number.";
    default:
      return "Please check your answer and try again.";
  }
}

export function deriveQualificationProfileFields(
  nodes: FlowGraphNode[],
  answers: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const node of nodes) {
    if (
      node.type !== "questionYesNo" &&
      node.type !== "questionFreeText" &&
      node.type !== "questionMultipleChoice"
    ) {
      continue;
    }
    const d = node.data as QuestionYesNoNodeData | QuestionFreeTextNodeData | QuestionMultipleChoiceNodeData;
    if (!d.saveToProfile) continue;

    let key = "";
    if (node.type === "questionYesNo") key = questionYesNoAnswerKey(d as QuestionYesNoNodeData);
    else if (node.type === "questionFreeText") key = questionFreeTextAnswerKey(d as QuestionFreeTextNodeData);
    else key = questionMcAnswerKey(d as QuestionMultipleChoiceNodeData);

    if (!Object.prototype.hasOwnProperty.call(answers, key)) continue;
    out[key] = {
      questionText: (d as { questionText?: string }).questionText ?? "",
      answer: answers[key],
    };
  }
  return out;
}

function buildSerializedPlatformPayload(n: FlowGraphNode): SerializedPlatformPayload {
  const nil: SerializedPlatformPayload = { whatsapp: null, messenger: null, instagram: null };

  switch (n.type) {
    case "trigger":
    case "condition":
    case "end":
    case "endQualified":
    case "endNotQualified":
      return { ...nil };
    case "sendMessage": {
      const d = n.data as SendMessageNodeData;
      const txt = String(d.message ?? "").trim();
      return {
        whatsapp: txt ? { type: "text", body: txt } : null,
        messenger: txt ? { type: "text", text: txt } : null,
        instagram: txt ? { type: "text", text: txt } : null,
      };
    }
    case "questionYesNo": {
      const d = n.data as QuestionYesNoNodeData;
      const q = String(d.questionText ?? "").trim() || "?";
      return {
        whatsapp: {
          type: "interactive_buttons",
          body: q,
          buttons: [
            { id: "yes", title: truncateWhatsAppTitle("Yes") },
            { id: "no", title: truncateWhatsAppTitle("No") },
          ],
        },
        messenger: {
          type: "quick_replies",
          text: q,
          quick_replies: [
            { content_type: "text", title: "Yes", payload: "yes" },
            { content_type: "text", title: "No", payload: "no" },
          ],
        },
        instagram: {
          type: "quick_replies",
          text: q,
          quick_replies: [
            { content_type: "text", title: "Yes", payload: "yes" },
            { content_type: "text", title: "No", payload: "no" },
          ],
        },
      };
    }
    case "questionFreeText": {
      const d = n.data as QuestionFreeTextNodeData;
      const q = String(d.questionText ?? "").trim() || "?";
      return {
        whatsapp: { type: "text", body: q },
        messenger: { type: "text", text: q },
        instagram: { type: "text", text: q },
      };
    }
    case "questionMultipleChoice": {
      const d = n.data as QuestionMultipleChoiceNodeData;
      const choices = d.choices?.length ? d.choices : [{ label: "", value: "" }];
      const q = String(d.questionText ?? "").trim() || "?";
      const cappedMc = choices.slice(0, 13);
      if (choices.length <= 3) {
        const buttons = choices.map((c, i) => ({
          id: c.value.trim() ? c.value.trim() : `choice_${i}`,
          title: truncateWhatsAppTitle(c.label.trim() || `Option ${i + 1}`),
        }));
        return {
          whatsapp: { type: "interactive_buttons", body: q, buttons },
          messenger: {
            type: "quick_replies",
            text: q,
            quick_replies: cappedMc.map((c, i) => ({
              content_type: "text" as const,
              title: truncateWhatsAppTitle(c.label.trim() || `Option ${i + 1}`),
              payload: String(c.value?.trim() || `choice_${i}`),
            })),
          },
          instagram: {
            type: "quick_replies",
            text: q,
            quick_replies: cappedMc.map((c, i) => ({
              content_type: "text" as const,
              title: truncateWhatsAppTitle(c.label.trim() || `Option ${i + 1}`),
              payload: String(c.value?.trim() || `choice_${i}`),
            })),
          },
        };
      }
      const rows = choices.slice(0, 10).map((c, i) => ({
        id: c.value.trim() ? c.value.trim() : `choice_${i}`,
        title: truncateWhatsAppTitle(c.label.trim() || `Option ${i + 1}`),
      }));
      return {
        whatsapp: {
          type: "interactive_list",
          body: q,
          sections: [{ rows }],
        },
        messenger: {
          type: "quick_replies",
          text: q,
          quick_replies: cappedMc.map((c, i) => ({
            content_type: "text" as const,
            title: truncateWhatsAppTitle(c.label.trim() || `Option ${i + 1}`),
            payload: String(c.value?.trim() || `choice_${i}`),
          })),
        },
        instagram: {
          type: "quick_replies",
          text: q,
          quick_replies: cappedMc.map((c, i) => ({
            content_type: "text" as const,
            title: truncateWhatsAppTitle(c.label.trim() || `Option ${i + 1}`),
            payload: String(c.value?.trim() || `choice_${i}`),
          })),
        },
      };
    }
    default:
      return { ...nil };
  }
}

import { submitQualification } from "@/features/qualifications/services/qualificationsApi";

export function submitToBackend(payload: QualificationPayload, _nodes?: FlowGraphNode[]): void {
  void submitQualification(payload).catch((err) => {
    // eslint-disable-next-line no-console
    console.error("[submitToBackend]", err);
  });
}

export type FlowSession = {
  sessionId: string;
  userId: string;
  channel: "whatsapp" | "messenger" | "instagram";
  flowId: string;
  currentNodeId: string;
  answers: Record<string, unknown>;
  startedAt: string;
  expiresAt: string;
};

export function serializeFlow(
  flowId: string,
  flowName: string,
  isActive: boolean,
  greeting: GreetingMessage,
  nodes: FlowGraphNode[],
  edges: FlowGraphEdge[],
): SerializedFlowPayload {
  const serNodes: SerializedNode[] = nodes.map((n) => {
    const data = n.data as FlowAnyNodeData & { label: string };
    const { label, ...rest } = data as { label: string } & Record<string, unknown>;
    /* platformPayload is consumed by the backend API bridge — never send directly from the frontend. */
    const platformPayload = buildSerializedPlatformPayload(n);
    return {
      id: n.id,
      type: n.type as SerializedNodeType,
      label: label ?? "",
      data: rest as SerializedNode["data"],
      position: { ...n.position },
      platformPayload,
    };
  });
  const serEdges: SerializedEdge[] = edges.map((e) => ({
    id: e.id,
    source: e.source,
    sourceHandle: e.sourceHandle ?? null,
    target: e.target,
    targetHandle: e.targetHandle ?? null,
  }));
  return {
    flowId,
    flowName,
    isActive,
    greeting: { ...greeting },
    nodes: serNodes,
    edges: serEdges,
  };
}

export function validateFlowGraph(
  nodes: FlowGraphNode[],
  edges: FlowGraphEdge[],
): string | null {
  const triggers = nodes.filter((n) => n.type === "trigger");
  if (triggers.length !== 1) return "A flow must have exactly one Trigger node.";
  const ends = nodes.filter(
    (n) => n.type === "end" || n.type === "endQualified" || n.type === "endNotQualified",
  );
  if (ends.length === 0) return "A flow must have at least one End node.";

  const triggerId = triggers[0]!.id;
  const nodeIds = new Set(nodes.map((n) => n.id));
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) continue;
    const list = adj.get(e.source) ?? [];
    list.push(e.target);
    adj.set(e.source, list);
  }
  const seen = new Set<string>();
  const q = [triggerId];
  while (q.length) {
    const id = q.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const t of adj.get(id) ?? []) q.push(t);
  }
  if (seen.size !== nodes.length) {
    return "Every node must be reachable from the Trigger (no disconnected nodes).";
  }

  const answerKeys: string[] = [];
  for (const n of nodes) {
    if (n.type === "questionYesNo") {
      answerKeys.push(questionYesNoAnswerKey(n.data as QuestionYesNoNodeData));
    } else if (n.type === "questionFreeText") {
      answerKeys.push(questionFreeTextAnswerKey(n.data as QuestionFreeTextNodeData));
    } else if (n.type === "questionMultipleChoice") {
      answerKeys.push(questionMcAnswerKey(n.data as QuestionMultipleChoiceNodeData));
    }
  }
  const seenKeys = new Map<string, number>();
  for (const key of answerKeys) {
    seenKeys.set(key, (seenKeys.get(key) ?? 0) + 1);
  }
  for (const [key, count] of seenKeys) {
    if (count > 1) {
      return `Two or more questions use the same answer key '${key}'. Each question text must be unique.`;
    }
  }

  return null;
}

/* --- Graph helpers (handles & connections) --- */

export function choiceHandleId(index: number): string {
  return `choice-${index}`;
}

/** Closing message on end / endQualified / endNotQualified nodes. */
export function readClosingMessage(data: Record<string, unknown> | undefined): string {
  return String(data?.message ?? "").trim();
}

export function getOutputHandlesForNode(node: FlowGraphNode): string[] {
  switch (node.type) {
    case "trigger":
    case "sendMessage":
    case "questionFreeText":
      return ["out"];
    case "questionYesNo":
      return ["yes", "continue", "no"];
    case "condition":
      return ["yes", "no"];
    case "questionMultipleChoice": {
      const data = node.data as QuestionMultipleChoiceNodeData;
      const n = Math.max(1, data.choices?.length ?? 1);
      return Array.from({ length: n }, (_, i) => choiceHandleId(i));
    }
    case "end":
    case "endQualified":
    case "endNotQualified":
      return [];
    default:
      return ["out"];
  }
}

export function isEndNodeKind(kind: FlowNodeKind): boolean {
  return kind === "end" || kind === "endQualified" || kind === "endNotQualified";
}

export function isQualificationEndKind(kind: FlowNodeKind): boolean {
  return kind === "endQualified" || kind === "endNotQualified";
}

export function hasInputHandle(kind: FlowNodeKind): boolean {
  return kind !== "trigger";
}

export function normFlowEdgeHandle(handle: string | null | undefined): string {
  const h = String(handle ?? "").trim();
  return h || "out";
}

/** True when at least one edge is attached to the given port. */
export function hasEdgeAtHandle(
  edges: FlowGraphEdge[],
  params: { nodeId: string; handleType: "source" | "target"; handleId: string },
): boolean {
  return removeEdgesAtHandle(edges, params).length < edges.length;
}

/** Remove edges attached to a specific node port (source or target handle). */
export function removeEdgesAtHandle(
  edges: FlowGraphEdge[],
  params: { nodeId: string; handleType: "source" | "target"; handleId: string },
): FlowGraphEdge[] {
  const { nodeId, handleType, handleId } = params;
  if (handleType === "source") {
    const want = normFlowEdgeHandle(handleId);
    return edges.filter(
      (e) => !(e.source === nodeId && normFlowEdgeHandle(e.sourceHandle) === want),
    );
  }
  // Each node has one input port — remove all incoming links.
  return edges.filter((e) => e.target !== nodeId);
}

/** Drop edges replaced by a new link (same target, or same source + handle). */
export function edgesWithoutConnectionConflicts(
  edges: FlowGraphEdge[],
  connection: { source: string; sourceHandle: string | null; target: string },
  exceptEdgeId?: string,
): FlowGraphEdge[] {
  const sh = normFlowEdgeHandle(connection.sourceHandle);
  return edges
    .filter((e) => e.id !== exceptEdgeId)
    .filter(
      (e) =>
        e.target !== connection.target &&
        !(e.source === connection.source && normFlowEdgeHandle(e.sourceHandle) === sh),
    );
}

export function canConnectFlow(args: {
  nodes: FlowGraphNode[];
  edges: FlowGraphEdge[];
  source: string;
  sourceHandle: string | null;
  target: string;
}): string | null {
  const { nodes, source, sourceHandle, target } = args;
  if (source === target) return "A node cannot connect to itself.";
  const src = nodes.find((n) => n.id === source);
  const tgt = nodes.find((n) => n.id === target);
  if (!src || !tgt) return "Invalid connection.";
  const outs = getOutputHandlesForNode(src);
  const h = normFlowEdgeHandle(sourceHandle);
  if (!outs.includes(h)) return "That output is not available.";
  if (!hasInputHandle(tgt.type)) return "This node cannot receive connections.";
  return null;
}

export function appendFlowConnection(
  edges: FlowGraphEdge[],
  connection: {
    source: string;
    sourceHandle: string | null;
    target: string;
    targetHandle?: string | null;
    id?: string;
  },
  exceptEdgeId?: string,
): FlowGraphEdge[] {
  const sh = normFlowEdgeHandle(connection.sourceHandle);
  const cleaned = edgesWithoutConnectionConflicts(
    edges,
    { source: connection.source, sourceHandle: sh, target: connection.target },
    exceptEdgeId,
  );
  return [
    ...cleaned,
    {
      id: connection.id ?? uid("e"),
      source: connection.source,
      target: connection.target,
      sourceHandle: sh,
      targetHandle: connection.targetHandle ?? null,
    },
  ];
}

export function flowHasTriggerNode(nodes: FlowGraphNode[]): boolean {
  return nodes.some((n) => n.type === "trigger");
}

export type EdgeBranchStyle = "yes" | "no" | "choice" | "neutral";

export function edgeBranchStyle(frType: FlowNodeKind, sourceHandle: string | null): EdgeBranchStyle {
  const h = sourceHandle ?? "";
  if (frType === "questionYesNo") {
    if (h === "yes") return "yes";
    if (h === "continue") return "neutral";
    if (h === "no") return "no";
  }
  if (frType === "condition") {
    if (h === "yes") return "yes";
    if (h === "no") return "no";
  }
  if (frType === "questionMultipleChoice" && /^choice-\d+$/.test(h)) return "choice";
  return "neutral";
}

export function kindLabel(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return "Trigger";
    case "sendMessage":
      return "Send Message";
    case "questionYesNo":
      return "Question (Yes/No)";
    case "questionFreeText":
      return "Question (Free Text)";
    case "questionMultipleChoice":
      return "Question (Multiple Choice)";
    case "condition":
      return "Condition";
    case "end":
      return "End";
    case "endQualified":
      return "End (Qualified)";
    case "endNotQualified":
      return "End (Not Qualified)";
  }
}

export function kindEditSubtitle(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return "The message clients tap to start this flow (shown with the greeting).";
    case "sendMessage":
      return "Sends WhatsApp messages to the client.";
    case "questionYesNo":
      return "Asks the client a yes/no question. Use the Continue path to keep asking questions, or Yes/No paths to branch the flow.";
    case "questionFreeText":
      return "Collects free-form text into a named variable.";
    case "questionMultipleChoice":
      return "Shows numbered choices; one output path per choice.";
    case "condition":
      return "Decides if the applicant qualifies based on how many Yes answers they gave.";
    case "end":
      return "Ends the flow with a closing message. No qualification outcome is recorded.";
    case "endQualified":
      return "Marks the applicant as qualified and saves their answers to the Qualifications tab.";
    case "endNotQualified":
      return "Marks the applicant as not qualified.";
  }
}

export function outputHandleLabel(node: FlowGraphNode, handle: string): string {
  if (node.type === "questionYesNo") {
    if (handle === "yes") return "Yes";
    if (handle === "continue") return "Continue (any answer)";
    if (handle === "no") return "No";
  }
  if (node.type === "condition") {
    if (handle === "yes") return "Qualified ✓";
    if (handle === "no") return "Not Qualified ✗";
  }
  if (node.type === "questionMultipleChoice" && /^choice-\d+$/.test(handle)) {
    const i = Number(handle.replace("choice-", ""));
    const ch = (node.data as QuestionMultipleChoiceNodeData).choices?.[i];
    const txt = ch?.label?.trim();
    if (txt) return txt;
    return `Choice ${i + 1}`;
  }
  return "";
}

export function getClientPromptForNode(node: FlowGraphNode): string {
  switch (node.type) {
    case "questionYesNo":
      return ((node.data as QuestionYesNoNodeData).questionText ?? "").trim();
    case "questionFreeText":
      return ((node.data as QuestionFreeTextNodeData).questionText ?? "").trim();
    case "questionMultipleChoice":
      return ((node.data as QuestionMultipleChoiceNodeData).questionText ?? "").trim();
    default:
      return "";
  }
}

export function normalizeFlowNode(node: FlowGraphNode): FlowGraphNode {
  switch (node.type) {
    case "questionMultipleChoice": {
      const d = node.data as QuestionMultipleChoiceNodeData & { saveToProfile?: boolean };
      const choices =
        Array.isArray(d.choices) && d.choices.length > 0
          ? d.choices.map((c) => ({ label: c.label ?? "", value: c.value ?? "" }))
          : [{ label: "", value: "" }];
      return {
        ...node,
        data: { ...d, choices, saveToProfile: Boolean(d.saveToProfile) },
      };
    }
    case "questionYesNo": {
      const d = node.data as QuestionYesNoNodeData & { saveToProfile?: boolean };
      return { ...node, data: { ...d, saveToProfile: Boolean(d.saveToProfile) } };
    }
    case "questionFreeText": {
      const d = node.data as QuestionFreeTextNodeData & { saveToProfile?: boolean };
      return { ...node, data: { ...d, saveToProfile: Boolean(d.saveToProfile) } };
    }
    case "condition": {
      const d = node.data as ConditionNodeData;
      let th = d.qualifyThreshold;
      if (th == null || !Number.isFinite(th)) th = 1;
      th = Math.min(20, Math.max(1, Math.floor(Number(th))));
      return { ...node, data: { ...d, qualifyThreshold: th } };
    }
    case "trigger": {
      const d = node.data as TriggerNodeData;
      const raw = String(d.clientMessage ?? "");
      const trimmed = raw.trim();
      return {
        ...node,
        data: {
          ...d,
          channels: Array.isArray(d.channels) ? d.channels : [],
          clientMessage:
            trimmed && looksLikeSlugifiedMessage(trimmed)
              ? humanizeSlugifiedMessage(trimmed)
              : raw,
        },
      };
    }
    default:
      return node;
  }
}

export function defaultNodeData(kind: FlowNodeKind): FlowAnyNodeData {
  switch (kind) {
    case "trigger":
      return {
        label: "Trigger",
        clientMessage: "",
        triggerType: "channel_open",
        keywords: [],
        channels: [],
      };
    case "sendMessage":
      return { label: "Send WhatsApp message", message: "", messageType: "text" };
    case "questionYesNo":
      return {
        label: "Yes / No question",
        questionText: "Would you like to continue?",
        variableName: "would_you_like_to_continue",
        saveToProfile: false,
      };
    case "questionFreeText":
      return {
        label: "Open question",
        questionText: "Please tell us more.",
        variableName: "",
        saveToProfile: false,
        validationType: "none",
      };
    case "questionMultipleChoice":
      return {
        label: "Multiple choice",
        questionText: "Pick one:",
        variableName: "",
        saveToProfile: false,
        choices: [
          { label: "Option 1", value: "option_1" },
          { label: "Option 2", value: "option_2" },
        ],
      };
    case "condition":
      return {
        label: "Check conditions",
        qualifyThreshold: 1,
      };
    case "end":
      return {
        label: "End",
        message: "",
      };
    case "endQualified":
      return {
        label: "Qualified",
        saveTo: "qualifications",
        message: "",
      };
    case "endNotQualified":
      return {
        label: "Not qualified",
        message: "",
      };
  }
}

export function rfNode(kind: FlowNodeKind, position: Partial<{ x: number; y: number }>): FlowGraphNode {
  return {
    id: uid("n"),
    type: kind,
    position: { x: position.x ?? 0, y: position.y ?? 0 },
    data: defaultNodeData(kind),
  };
}

export function migrateLegacyFlowDocument(raw: unknown): FlowDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id : uid("flow");
  const name = typeof o.name === "string" ? o.name : "Untitled flow";
  const description = typeof o.description === "string" ? o.description : "";
  const active = Boolean(o.active);
  const priority = Number.isFinite(Number(o.priority)) ? Number(o.priority) : 0;
  const lastEdited = typeof o.lastEdited === "string" ? o.lastEdited : formatEditedNow();
  const greeting: GreetingMessage =
    o.greeting && typeof o.greeting === "object"
      ? {
          enabled: Boolean((o.greeting as GreetingMessage).enabled),
          text:
            typeof (o.greeting as GreetingMessage).text === "string"
              ? (o.greeting as GreetingMessage).text
              : DEFAULT_GREETING_TEXT,
        }
      : { enabled: false, text: DEFAULT_GREETING_TEXT };

  const legacyNodes = o.nodes;
  if (!Array.isArray(legacyNodes)) return null;

  const looksLegacy =
    legacyNodes.length > 0 &&
    legacyNodes.some(
      (n) =>
        n &&
        typeof n === "object" &&
        "kind" in n &&
        typeof (n as { x?: unknown }).x === "number" &&
        !("position" in n),
    );

  if (!looksLegacy) {
    try {
      return {
        id,
        name,
        description,
        active,
        priority,
        lastEdited,
        greeting,
        nodes: legacyNodes.map((x) => normalizeFlowNode(x as FlowGraphNode)),
        edges: (Array.isArray(o.edges) ? o.edges : []) as FlowGraphEdge[],
      };
    } catch {
      return null;
    }
  }

  type LNode = {
    id: string;
    kind: string;
    x: number;
    y: number;
    title: string;
    description: string;
    clientPrompt?: string;
    choiceLabels?: string[];
  };
  type LEdge = { id: string; fromId: string; fromHandle: string; toId: string };

  const migratedNodes: FlowGraphNode[] = (legacyNodes as LNode[]).map((ln) => {
    const common = {
      id: ln.id,
      position: { x: ln.x, y: ln.y },
    };
    switch (ln.kind) {
      case "trigger":
        return {
          ...common,
          type: "trigger" as const,
          data: {
            label: ln.title || "Trigger",
            clientMessage: (ln.title || ln.description || "").trim(),
            triggerType: "keyword" as const,
            keywords: [] as string[],
            channels: [] as FlowTriggerChannel[],
          },
        };
      case "action":
      case "sendMessage":
        return {
          ...common,
          type: "sendMessage" as const,
          data: {
            label: ln.title || "Send message",
            message: `${ln.description || ""}${ln.description && ln.title ? "\n" : ""}${ln.title || ""}`.trim(),
            messageType: "text" as const,
          },
        };
      case "questionYesNo":
        return {
          ...common,
          type: "questionYesNo" as const,
          data: {
            label: ln.title || "Yes / No",
            questionText: ln.clientPrompt || ln.description || "Question?",
            variableName:
              slugifyVariableFromLabel(ln.clientPrompt || ln.title || ln.description || "") || "yes_no_answer",
            saveToProfile: false,
          },
        };
      case "questionFreeText":
        return {
          ...common,
          type: "questionFreeText" as const,
          data: {
            label: ln.title || "Question",
            questionText: ln.clientPrompt || ln.description || "",
            variableName:
              slugifyVariableFromLabel(ln.clientPrompt || ln.title || "") || "free_text_answer",
            validationType: "none" as const,
            saveToProfile: false,
          },
        };
      case "questionMultipleChoice": {
        const labels = ln.choiceLabels ?? ["Option A", "Option B", "Option C", "Option D"];
        const choices = labels.map((lab, i) => ({
          label: lab,
          value: slugifyVariableFromLabel(lab) || `choice_${i + 1}`,
        }));
        return {
          ...common,
          type: "questionMultipleChoice" as const,
          data: {
            label: ln.title || "Choices",
            questionText: ln.clientPrompt || ln.description || "",
            variableName:
              slugifyVariableFromLabel(ln.clientPrompt || ln.title || "") || "multiple_choice_answer",
            choices: choices.slice(0, Math.max(1, choices.length)),
            saveToProfile: false,
          },
        };
      }
      case "condition":
        return {
          ...common,
          type: "condition" as const,
          data: {
            label: ln.title || "Condition",
            qualifyThreshold: 1,
          },
        };
      case "transferCs":
        return {
          ...common,
          type: "endNotQualified" as const,
          data: {
            label: ln.title || "Transferred to Support",
            message: ln.description || "Transferred to customer support.",
          },
        };
      case "end":
        return {
          ...common,
          type: "end" as const,
          data: {
            label: ln.title || "End",
            message: ln.description || "",
          },
        };
      case "endQualified":
        return {
          ...common,
          type: "endQualified" as const,
          data: {
            label: ln.title || "Qualified",
            saveTo: "qualifications",
            message: ln.description || "",
          },
        };
      case "endNotQualified":
        return {
          ...common,
          type: "endNotQualified" as const,
          data: {
            label: ln.title || "Not qualified",
            message: ln.description || "",
          },
        };
      default:
        return {
          ...common,
          type: "sendMessage" as const,
          data: {
            label: ln.title || "Node",
            message: ln.description || "",
            messageType: "text" as const,
          },
        };
    }
  });

  const legEdges = Array.isArray(o.edges) ? (o.edges as LEdge[]) : [];
  const migratedEdges: FlowGraphEdge[] = legEdges.map((e) => ({
    id: e.id,
    source: e.fromId,
    target: e.toId,
    sourceHandle:
      e.fromHandle === "c0"
        ? "choice-0"
        : e.fromHandle === "c1"
          ? "choice-1"
          : e.fromHandle === "c2"
            ? "choice-2"
            : e.fromHandle === "c3"
              ? "choice-3"
              : e.fromHandle,
    targetHandle: null,
  }));

  return {
    id,
    name,
    description,
    active,
    priority,
    lastEdited,
    greeting,
    nodes: migratedNodes,
    edges: migratedEdges,
  };
}

/** Back-compat exports for tooling that predates `@xyflow/react` integration */
export type FlowCanvasNode = FlowGraphNode;

export type FlowCanvasEdge = FlowGraphEdge;

export function flowHasTrigger(nodes: FlowGraphNode[]): boolean {
  return flowHasTriggerNode(nodes);
}

export function getClientPrompt(node: FlowGraphNode): string {
  return getClientPromptForNode(node);
}

export function getOutputHandles(kindOrNode: FlowNodeKind | FlowGraphNode): string[] {
  if (typeof kindOrNode === "string") {
    return getOutputHandlesForNode(
      rfNode(kindOrNode, { x: 0, y: 0 }),
    );
  }
  return getOutputHandlesForNode(kindOrNode);
}
