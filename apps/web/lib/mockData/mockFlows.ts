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

/** Loan-taking flow — mostly yes/no eligibility checks, then loan details. */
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
      data: {
        clientMessage: "Apply for a loan",
        triggerType: "keyword",
        keywords: ["loan", "apply", "borrow", "تمويل"],
      },
      position: { x: 80, y: 60 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-guarantee",
      type: "questionYesNo",
      label: "Guarantee",
      data: {
        questionText: "Do you have a guarantee (collateral) for the loan?",
        variableName: "has_guarantee",
        saveToProfile: true,
      },
      position: { x: 80, y: 180 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-above-21",
      type: "questionYesNo",
      label: "Age",
      data: {
        questionText: "Are you above 21 years old?",
        variableName: "above_21",
        saveToProfile: true,
      },
      position: { x: 80, y: 300 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-resident",
      type: "questionYesNo",
      label: "Residency",
      data: {
        questionText: "Are you an Iraqi resident with a valid national ID?",
        variableName: "iraqi_resident",
        saveToProfile: true,
      },
      position: { x: 80, y: 420 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-stable-income",
      type: "questionYesNo",
      label: "Employment",
      data: {
        questionText: "Do you have stable employment or business income?",
        variableName: "stable_income",
        saveToProfile: true,
      },
      position: { x: 80, y: 540 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-income-threshold",
      type: "questionYesNo",
      label: "Income",
      data: {
        questionText: "Is your monthly income above 500,000 IQD?",
        variableName: "income_above_500k",
        saveToProfile: true,
      },
      position: { x: 80, y: 660 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-residency-duration",
      type: "questionYesNo",
      label: "Address",
      data: {
        questionText: "Have you lived at your current address for more than 1 year?",
        variableName: "residency_over_1_year",
        saveToProfile: true,
      },
      position: { x: 80, y: 780 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-loan-type",
      type: "questionMultipleChoice",
      label: "Loan type",
      data: {
        questionText: "What type of loan are you interested in?",
        variableName: "loan_type",
        choices: ["Personal loan", "Small business", "Vehicle", "Home improvement"],
        saveToProfile: false,
      },
      position: { x: 80, y: 900 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-amount",
      type: "questionFreeText",
      label: "Amount",
      data: {
        questionText: "How much would you like to borrow (IQD)?",
        variableName: "loan_amount",
        saveToProfile: false,
      },
      position: { x: 80, y: 1020 },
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
      position: { x: 80, y: 1140 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-fail-age",
      type: "endNotQualified",
      label: "Too young",
      data: {
        message: "You must be at least 21 years old to apply for a Vitas loan.",
      },
      position: { x: 360, y: 300 },
      platformPayload: emptyPayload,
    },
    {
      id: "n-fail-income",
      type: "endNotQualified",
      label: "Income too low",
      data: {
        message: "Unfortunately you do not meet the minimum income requirement right now.",
      },
      position: { x: 360, y: 660 },
      platformPayload: emptyPayload,
    },
  ],
  edges: [
    { id: "e1", source: "n-trigger", sourceHandle: null, target: "n-guarantee", targetHandle: null },
    { id: "e2", source: "n-guarantee", sourceHandle: null, target: "n-above-21", targetHandle: null },
    { id: "e3", source: "n-above-21", sourceHandle: "yes", target: "n-resident", targetHandle: null },
    { id: "e4", source: "n-above-21", sourceHandle: "no", target: "n-fail-age", targetHandle: null },
    { id: "e5", source: "n-resident", sourceHandle: "yes", target: "n-stable-income", targetHandle: null },
    { id: "e6", source: "n-stable-income", sourceHandle: "yes", target: "n-income-threshold", targetHandle: null },
    { id: "e7", source: "n-income-threshold", sourceHandle: "yes", target: "n-residency-duration", targetHandle: null },
    { id: "e8", source: "n-income-threshold", sourceHandle: "no", target: "n-fail-income", targetHandle: null },
    { id: "e9", source: "n-residency-duration", sourceHandle: "yes", target: "n-loan-type", targetHandle: null },
    { id: "e10", source: "n-loan-type", sourceHandle: null, target: "n-amount", targetHandle: null },
    { id: "e11", source: "n-amount", sourceHandle: null, target: "n-qualified", targetHandle: null },
  ],
};

export const MOCK_FLOWS: ApiFlowRecord[] = [
  {
    id: MOCK_FLOW_ID,
    companyId: MOCK_COMPANY_ID,
    name: "Loan Application",
    description:
      "Screens loan applicants with yes/no checks: guarantee, age (21+), residency, stable income, and income threshold. Qualified leads are saved to Qualifications.",
    status: "published",
    isActive: true,
    priority: 10,
    draftGraph: LOAN_GRAPH,
    platformGreeting: LOAN_GRAPH.greeting,
    publishedVersionId: "mock-flow-loan-v1-pub",
    createdAt: daysAgo(120),
    updatedAt: daysAgo(3),
  },
];

export function getMockFlows(): ApiFlowRecord[] {
  return MOCK_FLOWS;
}
