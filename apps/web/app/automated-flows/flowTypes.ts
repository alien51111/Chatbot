export type FlowNodeKind =
  | "trigger"
  | "condition"
  | "action"
  | "questionYesNo"
  | "questionFreeText"
  | "questionMultipleChoice"
  | "transferCs"
  | "endQualified"
  | "endNotQualified";

export interface FlowCanvasNode {
  id: string;
  kind: FlowNodeKind;
  x: number;
  y: number;
  title: string;
  description: string;
  /** Shown to the end user in chat / test (question nodes). Falls back to `description` if empty. */
  clientPrompt?: string;
  /** Labels for multiple-choice outputs `c0`–`c3` (four slots). */
  choiceLabels?: string[];
}

export interface FlowCanvasEdge {
  id: string;
  fromId: string;
  fromHandle: string;
  toId: string;
}

export interface FlowDocument {
  id: string;
  name: string;
  description: string;
  active: boolean;
  lastEdited: string;
  nodes: FlowCanvasNode[];
  edges: FlowCanvasEdge[];
}

export const STORAGE_KEY = "vitas-automated-flows-v1";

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

export function kindLabel(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return "Trigger";
    case "condition":
      return "Condition";
    case "action":
      return "Action";
    case "questionYesNo":
      return "Question (Yes/No)";
    case "questionFreeText":
      return "Question (Free Text)";
    case "questionMultipleChoice":
      return "Question (Multiple Choice)";
    case "transferCs":
      return "Transferred to Customer Service";
    case "endQualified":
      return "End (Qualified)";
    case "endNotQualified":
      return "End (Not Qualified)";
  }
}

/** Short subtitle for the node edit panel (inspired by flow-builder references). */
export function kindEditSubtitle(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return "Start the flow when an event or message matches.";
    case "condition":
      return "Branch on a rule or tag — True vs False paths.";
    case "action":
      return "Send a message or perform an automated step.";
    case "questionYesNo":
      return "Ask a yes or no question; route by the user’s answer.";
    case "questionFreeText":
      return "Collect free-form text before the next step.";
    case "questionMultipleChoice":
      return "Offer answer options; each option can link to its own path.";
    case "transferCs":
      return "Hand the conversation off to your support queue.";
    case "endQualified":
      return "Mark the conversation as qualified and close this path.";
    case "endNotQualified":
      return "End this path as not qualified or disqualified.";
  }
}

export type EdgeBranchStyle = "yes" | "no" | "choice" | "neutral";

export function edgeBranchStyle(fromKind: FlowNodeKind, fromHandle: string): EdgeBranchStyle {
  if (fromKind === "questionYesNo" || fromKind === "condition") {
    if (fromHandle === "yes") return "yes";
    if (fromHandle === "no") return "no";
  }
  if (fromKind === "questionMultipleChoice" && fromHandle.startsWith("c")) return "choice";
  return "neutral";
}

export function hasInput(kind: FlowNodeKind): boolean {
  return kind !== "trigger";
}

export function getOutputHandles(kind: FlowNodeKind): string[] {
  switch (kind) {
    case "trigger":
    case "action":
    case "questionFreeText":
    case "transferCs":
      return ["out"];
    case "condition":
    case "questionYesNo":
      return ["yes", "no"];
    case "questionMultipleChoice":
      return ["c0", "c1", "c2", "c3"];
    case "endQualified":
    case "endNotQualified":
      return [];
    default:
      return ["out"];
  }
}

export const DEFAULT_MC_LABELS: [string, string, string, string] = ["Option A", "Option B", "Option C", "Option D"];

/** Text the customer sees for question-style nodes. */
export function getClientPrompt(n: FlowCanvasNode): string {
  const p = n.clientPrompt?.trim();
  if (p) return p;
  const d = n.description?.trim();
  if (d) return d;
  return n.title?.trim() || "";
}

export function normalizeFlowNode(n: FlowCanvasNode): FlowCanvasNode {
  if (n.kind !== "questionMultipleChoice") return n;
  const cur = n.choiceLabels;
  if (Array.isArray(cur) && cur.length === 4) return n;
  return { ...n, choiceLabels: [...DEFAULT_MC_LABELS] };
}

export function outputHandleLabel(node: FlowCanvasNode, handle: string): string {
  const kind = node.kind;
  if (kind === "questionYesNo") {
    if (handle === "yes") return "Yes";
    if (handle === "no") return "No";
  }
  if (kind === "condition") {
    if (handle === "yes") return "True";
    if (handle === "no") return "False";
  }
  if (kind === "questionMultipleChoice" && handle.startsWith("c")) {
    const i = Number(handle.slice(1));
    const labels = node.choiceLabels;
    const label =
      Array.isArray(labels) && Number.isFinite(i) && i >= 0 && i < labels.length
        ? labels[i]?.trim()
        : "";
    if (label) return label;
    return `Choice ${String.fromCharCode(65 + i)}`;
  }
  return "";
}

/** Fields used when spawning a new node from the palette (plus `id`, `kind`, `x`, `y`). */
export type FlowNodeSeed = Pick<FlowCanvasNode, "title" | "description"> & {
  clientPrompt?: string;
  choiceLabels?: string[];
};

export function defaultNodeCopy(kind: FlowNodeKind): FlowNodeSeed {
  switch (kind) {
    case "trigger":
      return { title: "User sends message", description: "Starts when keywords match or channel opens." };
    case "condition":
      return { title: "Check eligibility", description: "Branch based on a rule or tag." };
    case "action":
      return { title: "Send message", description: "Send a templated reply to the user." };
    case "questionYesNo":
      return {
        title: "Ask yes / no",
        description: "Internal note for builders (optional).",
        clientPrompt: "Would you like to continue?",
      };
    case "questionFreeText":
      return {
        title: "Ask open question",
        description: "Internal note for builders (optional).",
        clientPrompt: "Please tell us a bit more.",
      };
    case "questionMultipleChoice":
      return {
        title: "Present options",
        description: "Internal note for builders (optional).",
        clientPrompt: "Pick one of the following:",
        choiceLabels: [...DEFAULT_MC_LABELS],
      };
    case "transferCs":
      return { title: "Transfer to agent", description: "Hand off to customer service queue." };
    case "endQualified":
      return { title: "Qualified", description: "Mark conversation as qualified." };
    case "endNotQualified":
      return { title: "Not qualified", description: "Close flow as not qualified." };
  }
}

export function kindCategory(kind: FlowNodeKind): "trigger" | "condition" | "action" | "end" {
  if (kind === "trigger") return "trigger";
  if (kind === "condition" || kind === "questionYesNo" || kind === "transferCs") return "condition";
  if (kind === "endQualified" || kind === "endNotQualified") return "end";
  return "action";
}

export function canConnect(args: {
  nodes: FlowCanvasNode[];
  edges: FlowCanvasEdge[];
  fromId: string;
  fromHandle: string;
  toId: string;
}): string | null {
  const { nodes, edges, fromId, fromHandle, toId } = args;
  if (fromId === toId) return "A node cannot connect to itself.";
  const source = nodes.find((n) => n.id === fromId);
  const target = nodes.find((n) => n.id === toId);
  if (!source || !target) return "Invalid connection.";
  if (!getOutputHandles(source.kind).includes(fromHandle)) return "That output is not available.";
  if (!hasInput(target.kind)) return "This node cannot receive connections.";
  if (edges.some((e) => e.toId === toId)) return "Target already has an incoming connection.";
  if (edges.some((e) => e.fromId === fromId && e.fromHandle === fromHandle))
    return "This output is already in use.";
  return null;
}

export function flowHasTrigger(nodes: FlowCanvasNode[]): boolean {
  return nodes.some((n) => n.kind === "trigger");
}
