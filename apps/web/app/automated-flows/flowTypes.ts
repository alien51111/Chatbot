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

export function outputHandleLabel(kind: FlowNodeKind, handle: string): string {
  if (kind === "condition" || kind === "questionYesNo") {
    if (handle === "yes") return "Yes";
    if (handle === "no") return "No";
  }
  if (kind === "questionMultipleChoice" && handle.startsWith("c")) {
    const i = Number(handle.slice(1));
    return `Choice ${String.fromCharCode(65 + i)}`;
  }
  return "";
}

export function defaultNodeCopy(kind: FlowNodeKind): Pick<FlowCanvasNode, "title" | "description"> {
  switch (kind) {
    case "trigger":
      return { title: "User sends message", description: "Starts when keywords match or channel opens." };
    case "condition":
      return { title: "Check eligibility", description: "Branch based on a rule or tag." };
    case "action":
      return { title: "Send message", description: "Send a templated reply to the user." };
    case "questionYesNo":
      return { title: "Ask yes / no", description: "Wait for a yes or no style answer." };
    case "questionFreeText":
      return { title: "Ask open question", description: "Collect free-form text from the user." };
    case "questionMultipleChoice":
      return { title: "Present options", description: "Offer choices; route per selection." };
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
