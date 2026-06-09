// This store holds answers collected from Automated Flow conversations.
// Frontend-only for now; backend will replace this with API calls.

export type FlowAnswerRecord = {
  questionText: string;
  answer: unknown;
  flowName: string;
  nodeType: "questionYesNo" | "questionFreeText" | "questionMultipleChoice";
  answeredAt: string;
};

export type LeadFlowAnswers = {
  leadId: string;
  answers: FlowAnswerRecord[];
};

const STORAGE_KEY = "vitas_flow_answers";

function loadStore(): Record<string, LeadFlowAnswers> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, LeadFlowAnswers>;
  } catch {
    return {};
  }
}

function saveStore(store: Record<string, LeadFlowAnswers>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

/** Save answers for a lead. If lead does not exist, creates the entry. */
export function saveFlowAnswersForLead(leadId: string, newAnswers: FlowAnswerRecord[]): void {
  if (!newAnswers.length) return;
  const store = loadStore();
  const existing = store[leadId] ?? { leadId, answers: [] };
  const merged = [...existing.answers];
  for (const newA of newAnswers) {
    const idx = merged.findIndex(
      (a) => a.questionText === newA.questionText && a.flowName === newA.flowName,
    );
    if (idx >= 0) merged[idx] = newA;
    else merged.push(newA);
  }
  store[leadId] = { leadId, answers: merged };
  saveStore(store);
}

/** Get all flow answers for a lead. Returns empty array if not found. */
export function getFlowAnswersForLead(leadId: string): FlowAnswerRecord[] {
  return loadStore()[leadId]?.answers ?? [];
}

/** Check if a lead has any flow answers. */
export function leadHasFlowAnswers(leadId: string): boolean {
  return getFlowAnswersForLead(leadId).length > 0;
}
