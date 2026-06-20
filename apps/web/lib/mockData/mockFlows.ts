import type { ApiFlowRecord } from "@/features/automated-flows/services/flowsApi";
import {
  DEFAULT_GREETING_TEXT,
  type SerializedFlowPayload,
} from "@/features/automated-flows/types/flowTypes";
import { MOCK_COMPANY_ID, daysAgo } from "./shared";

/** The flow that produced the demo leads and flow answers. */
export const MOCK_FLOW_ID = "mock-flow-loan-v1";

const emptyPayload = {
  whatsapp: null,
  messenger: null,
  instagram: null,
};

/**
 * Loan Application — main spine on Continue (centre port).
 *
 * Yes / No side paths optionally show a brief note then rejoin the next
 * question. All answers are collected first; a Condition node at the end
 * counts Yes answers (threshold 5 of 6) and routes to Qualified / Not Qualified.
 *
 * Layout:
 *   centre x=480 · side cards under parent bottom-left / bottom-right
 *   normal spine gap 200px · Yes/No side cards sit below parent
 */
const SPINE_X = 480;
const NODE_W = 280;
const LEFT_X = SPINE_X - NODE_W / 2 - 60;
const RIGHT_X = SPINE_X + NODE_W / 2 + 60;
const ROW = 200;
const NODE_H = 150;
/** Side-branch cards sit just below the bottom of the parent question node. */
const BRANCH_DROP = 165;
/** Next spine row after a Yes/No block (side cards + breathing room). */
const afterBranch = (parentY: number) => parentY + BRANCH_DROP + NODE_H + 40;
const sideY = (parentY: number) => parentY + BRANCH_DROP;

// Spine Y positions (computed once for a compact, readable canvas)
const Y = {
  trigger: 0,
  welcome: ROW,
  guarantee: ROW * 2,
  above21: afterBranch(ROW * 2),
  resident: afterBranch(afterBranch(ROW * 2)),
  stable: afterBranch(afterBranch(ROW * 2)) + ROW,
  income: afterBranch(afterBranch(ROW * 2)) + ROW * 2,
  address: afterBranch(afterBranch(ROW * 2)) + ROW * 3,
  loanType: afterBranch(afterBranch(ROW * 2)) + ROW * 4,
  amount: afterBranch(afterBranch(ROW * 2)) + ROW * 5,
  condition: afterBranch(afterBranch(ROW * 2)) + ROW * 6,
} as const;

const LOAN_GRAPH: SerializedFlowPayload = {
  flowId: MOCK_FLOW_ID,
  flowName: "Loan Application",
  isActive: true,
  greeting: { enabled: true, text: DEFAULT_GREETING_TEXT },
  nodes: [
    {
      id: "n-trigger",
      type: "trigger",
      label: "Start",
      data: { clientMessage: "Apply for a loan", triggerType: "keyword", keywords: ["loan", "apply", "قرض", "تمويل", "قروض", "borrow", "financing", "qualify"] },
      position: { x: SPINE_X, y: Y.trigger },
      platformPayload: emptyPayload,
    },
    {
      id: "n-welcome",
      type: "sendMessage",
      label: "Welcome",
      data: {
        label: "Welcome",
        message:
          "Welcome to Vitas Iraq! I'll ask a few quick yes/no questions to check your eligibility, then we'll confirm loan details.",
        messageType: "text",
      },
      position: { x: SPINE_X, y: Y.welcome },
      platformPayload: emptyPayload,
    },
    // ── Q1 Guarantee ──────────────────────────────────────────────────────
    {
      id: "n-q-guarantee",
      type: "questionYesNo",
      label: "Guarantee",
      data: {
        label: "Guarantee",
        questionText: "Do you have a guarantee (collateral) for the loan?",
        variableName: "has_guarantee",
        saveToProfile: true,
      },
      position: { x: SPINE_X, y: Y.guarantee },
      platformPayload: emptyPayload,
    },
    {
      id: "n-msg-guarantee-yes",
      type: "sendMessage",
      label: "Collateral noted",
      data: {
        label: "Collateral noted",
        message: "Great — we'll factor your collateral into the offer.",
        messageType: "text",
      },
      position: { x: LEFT_X, y: sideY(Y.guarantee) },
      platformPayload: emptyPayload,
    },
    {
      id: "n-msg-guarantee-no",
      type: "sendMessage",
      label: "No collateral",
      data: {
        label: "No collateral",
        message: "No problem — unsecured options may still be available.",
        messageType: "text",
      },
      position: { x: RIGHT_X, y: sideY(Y.guarantee) },
      platformPayload: emptyPayload,
    },
    // ── Q2 Age ────────────────────────────────────────────────────────────
    {
      id: "n-q-above21",
      type: "questionYesNo",
      label: "Age 21+",
      data: {
        label: "Age 21+",
        questionText: "Are you above 21 years old?",
        variableName: "above_21",
        saveToProfile: true,
      },
      position: { x: SPINE_X, y: Y.above21 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-msg-age-yes",
      type: "sendMessage",
      label: "Age OK",
      data: { label: "Age OK", message: "Thank you — age requirement met.", messageType: "text" },
      position: { x: LEFT_X, y: sideY(Y.above21) },
      platformPayload: emptyPayload,
    },
    {
      id: "n-msg-age-no",
      type: "sendMessage",
      label: "Age note",
      data: {
        label: "Age note",
        message: "Noted — we'll still record your answer for review.",
        messageType: "text",
      },
      position: { x: RIGHT_X, y: sideY(Y.above21) },
      platformPayload: emptyPayload,
    },
    // ── Q3–Q6 (continue spine only) ───────────────────────────────────────
    {
      id: "n-q-resident",
      type: "questionYesNo",
      label: "Residency",
      data: {
        label: "Residency",
        questionText: "Are you an Iraqi resident with a valid national ID?",
        variableName: "iraqi_resident",
        saveToProfile: true,
      },
      position: { x: SPINE_X, y: Y.resident },
      platformPayload: emptyPayload,
    },
    {
      id: "n-q-stable-income",
      type: "questionYesNo",
      label: "Employment",
      data: {
        label: "Employment",
        questionText: "Do you have stable employment or business income?",
        variableName: "stable_income",
        saveToProfile: true,
      },
      position: { x: SPINE_X, y: Y.stable },
      platformPayload: emptyPayload,
    },
    {
      id: "n-q-income500k",
      type: "questionYesNo",
      label: "Income",
      data: {
        label: "Income",
        questionText: "Is your monthly income above 500,000 IQD?",
        variableName: "income_above_500k",
        saveToProfile: true,
      },
      position: { x: SPINE_X, y: Y.income },
      platformPayload: emptyPayload,
    },
    {
      id: "n-q-residency",
      type: "questionYesNo",
      label: "Address",
      data: {
        label: "Address",
        questionText: "Have you lived at your current address for more than 1 year?",
        variableName: "residency_over_1_year",
        saveToProfile: true,
      },
      position: { x: SPINE_X, y: Y.address },
      platformPayload: emptyPayload,
    },
    // ── Loan details ──────────────────────────────────────────────────────
    {
      id: "n-q-loan-type",
      type: "questionMultipleChoice",
      label: "Loan type",
      data: {
        label: "Loan type",
        questionText: "What type of loan are you interested in?",
        variableName: "loan_type",
        choices: [
          { label: "Personal loan", value: "personal" },
          { label: "Small business", value: "business" },
          { label: "Vehicle", value: "vehicle" },
          { label: "Home improvement", value: "home" },
        ],
        saveToProfile: false,
      },
      position: { x: SPINE_X, y: Y.loanType },
      platformPayload: emptyPayload,
    },
    {
      id: "n-q-amount",
      type: "questionFreeText",
      label: "Amount",
      data: {
        label: "Amount",
        questionText: "How much would you like to borrow (IQD)?",
        variableName: "loan_amount",
        saveToProfile: false,
        validationType: "number",
      },
      position: { x: SPINE_X, y: Y.amount },
      platformPayload: emptyPayload,
    },
    // ── Qualification decision ────────────────────────────────────────────
    {
      id: "n-condition",
      type: "condition",
      label: "Qualification check",
      data: {
        label: "Qualification check",
        qualifyThreshold: 5,
      },
      position: { x: SPINE_X, y: Y.condition },
      platformPayload: emptyPayload,
    },
    {
      id: "n-qualified",
      type: "endQualified",
      label: "Qualified",
      data: {
        saveTo: "qualifications",
        message: "You are pre-qualified! A loan officer will contact you shortly.",
      },
      position: { x: LEFT_X, y: sideY(Y.condition) },
      platformPayload: emptyPayload,
    },
    {
      id: "n-not-qualified",
      type: "endNotQualified",
      label: "Not qualified",
      data: {
        message: "Unfortunately you do not meet the minimum eligibility criteria right now.",
      },
      position: { x: RIGHT_X, y: sideY(Y.condition) },
      platformPayload: emptyPayload,
    },
  ],
  edges: [
    // Trigger → Welcome → Q1
    { id: "e01", source: "n-trigger", sourceHandle: "out", target: "n-welcome", targetHandle: null },
    { id: "e02", source: "n-welcome", sourceHandle: "out", target: "n-q-guarantee", targetHandle: null },

    // Q1 Guarantee — continue spine + yes/no side notes rejoin Q2
    { id: "e03", source: "n-q-guarantee", sourceHandle: "continue", target: "n-q-above21", targetHandle: null },
    { id: "e04", source: "n-q-guarantee", sourceHandle: "yes", target: "n-msg-guarantee-yes", targetHandle: null },
    { id: "e05", source: "n-q-guarantee", sourceHandle: "no", target: "n-msg-guarantee-no", targetHandle: null },
    { id: "e06", source: "n-msg-guarantee-yes", sourceHandle: "out", target: "n-q-above21", targetHandle: null },
    { id: "e07", source: "n-msg-guarantee-no", sourceHandle: "out", target: "n-q-above21", targetHandle: null },

    // Q2 Age — continue spine + yes/no side notes rejoin Q3
    { id: "e08", source: "n-q-above21", sourceHandle: "continue", target: "n-q-resident", targetHandle: null },
    { id: "e09", source: "n-q-above21", sourceHandle: "yes", target: "n-msg-age-yes", targetHandle: null },
    { id: "e10", source: "n-q-above21", sourceHandle: "no", target: "n-msg-age-no", targetHandle: null },
    { id: "e11", source: "n-msg-age-yes", sourceHandle: "out", target: "n-q-resident", targetHandle: null },
    { id: "e12", source: "n-msg-age-no", sourceHandle: "out", target: "n-q-resident", targetHandle: null },

    // Q3 → Q4 → Q5 → Q6 (continue spine)
    { id: "e13", source: "n-q-resident", sourceHandle: "continue", target: "n-q-stable-income", targetHandle: null },
    { id: "e14", source: "n-q-stable-income", sourceHandle: "continue", target: "n-q-income500k", targetHandle: null },
    { id: "e15", source: "n-q-income500k", sourceHandle: "continue", target: "n-q-residency", targetHandle: null },
    { id: "e16", source: "n-q-residency", sourceHandle: "continue", target: "n-q-loan-type", targetHandle: null },

    // Loan type — all choices → amount
    { id: "e17", source: "n-q-loan-type", sourceHandle: "choice-0", target: "n-q-amount", targetHandle: null },
    { id: "e18", source: "n-q-loan-type", sourceHandle: "choice-1", target: "n-q-amount", targetHandle: null },
    { id: "e19", source: "n-q-loan-type", sourceHandle: "choice-2", target: "n-q-amount", targetHandle: null },
    { id: "e20", source: "n-q-loan-type", sourceHandle: "choice-3", target: "n-q-amount", targetHandle: null },

    // Amount → Condition → outcomes
    { id: "e21", source: "n-q-amount", sourceHandle: "out", target: "n-condition", targetHandle: null },
    { id: "e22", source: "n-condition", sourceHandle: "yes", target: "n-qualified", targetHandle: null },
    { id: "e23", source: "n-condition", sourceHandle: "no", target: "n-not-qualified", targetHandle: null },
  ],
};

export const MOCK_FLOWS: ApiFlowRecord[] = [
  {
    id: MOCK_FLOW_ID,
    companyId: MOCK_COMPANY_ID,
    name: "Loan Application",
    description:
      "Collects guarantee, age, residency, income, and loan details via Continue paths. Yes/No side paths show brief notes then rejoin. A Condition node (5+ Yes answers) decides qualification.",
    status: "published",
    isActive: true,
    priority: 10,
    draftGraph: LOAN_GRAPH,
    platformGreeting: LOAN_GRAPH.greeting,
    publishedVersionId: "mock-flow-loan-v1-pub",
    createdAt: daysAgo(120),
    updatedAt: daysAgo(1),
  },
];

export function getMockFlows(): ApiFlowRecord[] {
  return MOCK_FLOWS;
}
