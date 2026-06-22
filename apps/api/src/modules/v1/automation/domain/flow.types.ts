export type FlowNodeType =
  | 'trigger'
  | 'sendMessage'
  | 'questionYesNo'
  | 'questionFreeText'
  | 'questionMultipleChoice'
  | 'condition'
  | 'end'
  | 'endQualified'
  | 'endNotQualified';

export type NodeVisibility = 'render' | 'silent' | 'terminal';

export type GreetingMessage = {
  enabled: boolean;
  text: string;
};

export type SerializedEdge = {
  id: string;
  source: string;
  sourceHandle: string | null;
  target: string;
  targetHandle: string | null;
};

export type WhatsAppPayload =
  | { type: 'text'; body: string }
  | {
      type: 'interactive_buttons';
      body: string;
      buttons: { id: string; title: string }[];
    }
  | {
      type: 'interactive_list';
      body: string;
      sections: { rows: { id: string; title: string }[] }[];
    };

export type MessengerPayload =
  | { type: 'text'; text: string }
  | {
      type: 'quick_replies';
      text: string;
      quick_replies: { content_type: 'text'; title: string; payload: string }[];
    };

export type PlatformPayload = {
  whatsapp: WhatsAppPayload | null;
  messenger: MessengerPayload | null;
  instagram: MessengerPayload | null;
};

export type SerializedNode = {
  id: string;
  type: FlowNodeType;
  label: string;
  data: Record<string, unknown>;
  position: { x: number; y: number };
  platformPayload: PlatformPayload;
};

export type SerializedFlowGraph = {
  flowId: string;
  flowName: string;
  isActive: boolean;
  greeting: GreetingMessage;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
};

export type ExecutionNode = {
  id: string;
  type: FlowNodeType;
  visibility: NodeVisibility;
  label: string;
  data: Record<string, unknown>;
  platformPayload: PlatformPayload;
  outputHandles: string[];
};

export type ExecutionGraph = {
  flowId: string;
  flowName: string;
  greeting: GreetingMessage;
  nodes: Record<string, ExecutionNode>;
  edges: Record<string, string>;
  triggerNodeId: string;
};

export type ValidationIssue = {
  code: string;
  message: string;
  nodeId?: string;
  severity: 'error' | 'warning';
};

export type ValidationReport = {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
};

export type FlowSessionRecord = {
  id: string;
  company_id: string;
  conversation_id: string;
  flow_id: string;
  flow_version_id: string;
  channel: string;
  current_node_id: string;
  variables: Record<string, unknown>;
  answers: Record<string, unknown>;
  awaiting_input: boolean;
  status: 'active' | 'paused' | 'completed' | 'abandoned' | 'handed_off';
  visit_counts: Record<string, number>;
  version: number;
};

export type ClientMessage = {
  body: string;
  platformPayload: PlatformPayload;
  sourceNodeType?: FlowNodeType;
};

export type ProfileFieldAnswer = {
  questionText: string;
  answer: unknown;
};

export type QualificationSubmitPayload = {
  companyId: string;
  conversationId?: string | null;
  flowId: string;
  flowSessionId?: string | null;
  flowVersionId?: string | null;
  channel: string;
  qualified: boolean;
  fullName?: string | null;
  phone?: string | null;
  profileFields: Record<string, ProfileFieldAnswer>;
  criteria?: Record<string, unknown>;
  branchChosen?: string | null;
  transferredToSupport?: boolean;
  endMessage?: string | null;
  /** Flow builder test runs — no real conversation/session/version. */
  simulation?: boolean;
};

export type InboundFlowInput = {
  text?: string;
  buttonId?: string;
  choiceId?: string;
};

export type FlowEngineResult = {
  sessionId: string | null;
  completed: boolean;
  messages: ClientMessage[];
  /** Session row was updated concurrently; caller should retry once then defer to AI. */
  deferToAi?: boolean;
  /** Customer was escalated to human support (e.g. repeated unrecognized Yes/No). */
  handover?: boolean;
};
