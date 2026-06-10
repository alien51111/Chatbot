import type { FlowAnswerRow } from "@/features/qualifications/services/qualificationsApi";
import { MOCK_LEAD_IDS } from "./mockLeads";
import { daysAgo, hoursAgo, minutesAgo } from "./shared";

/**
 * Answers captured by the "Loan Application" automated flow,
 * keyed by lead id. They match the chat transcripts in `mockMessages.ts`.
 */

type AnswerSeed = {
  questionKey: string;
  questionText: string;
  answerValue: unknown;
  nodeType: "questionYesNo" | "questionFreeText" | "questionMultipleChoice";
};

function buildAnswers(leadId: string, startedAt: string, seeds: AnswerSeed[]): FlowAnswerRow[] {
  const startMs = new Date(startedAt).getTime();
  return seeds.map((seed, index) => ({
    id: `${leadId}-answer-${index + 1}`,
    questionKey: seed.questionKey,
    questionText: seed.questionText,
    answerValue: seed.answerValue,
    nodeType: seed.nodeType,
    createdAt: new Date(startMs + index * 60_000).toISOString(),
  }));
}

const Q = {
  guarantee: {
    questionKey: "has_guarantee",
    questionText: "Do you have a guarantee (collateral) for the loan?",
    nodeType: "questionYesNo" as const,
  },
  above21: {
    questionKey: "above_21",
    questionText: "Are you above 21 years old?",
    nodeType: "questionYesNo" as const,
  },
  resident: {
    questionKey: "iraqi_resident",
    questionText: "Are you an Iraqi resident with a valid national ID?",
    nodeType: "questionYesNo" as const,
  },
  stableIncome: {
    questionKey: "stable_income",
    questionText: "Do you have stable employment or business income?",
    nodeType: "questionYesNo" as const,
  },
  income500k: {
    questionKey: "income_above_500k",
    questionText: "Is your monthly income above 500,000 IQD?",
    nodeType: "questionYesNo" as const,
  },
  residency: {
    questionKey: "residency_over_1_year",
    questionText: "Have you lived at your current address for more than 1 year?",
    nodeType: "questionYesNo" as const,
  },
  loanType: {
    questionKey: "loan_type",
    questionText: "What type of loan are you interested in?",
    nodeType: "questionMultipleChoice" as const,
  },
  amount: {
    questionKey: "loan_amount",
    questionText: "How much would you like to borrow (IQD)?",
    nodeType: "questionFreeText" as const,
  },
};

export const MOCK_FLOW_ANSWERS_BY_LEAD: Record<string, FlowAnswerRow[]> = {
  [MOCK_LEAD_IDS.ahmed]: buildAnswers(MOCK_LEAD_IDS.ahmed, hoursAgo(2), [
    { ...Q.guarantee, answerValue: true },
    { ...Q.above21, answerValue: true },
    { ...Q.resident, answerValue: true },
    { ...Q.stableIncome, answerValue: true },
    { ...Q.income500k, answerValue: true },
    { ...Q.residency, answerValue: true },
    { ...Q.loanType, answerValue: "Personal loan" },
    { ...Q.amount, answerValue: "5,000,000" },
  ]),
  [MOCK_LEAD_IDS.yasmin]: buildAnswers(MOCK_LEAD_IDS.yasmin, daysAgo(1.1), [
    { ...Q.guarantee, answerValue: true },
    { ...Q.above21, answerValue: true },
    { ...Q.resident, answerValue: true },
    { ...Q.stableIncome, answerValue: true },
    { ...Q.income500k, answerValue: true },
    { ...Q.residency, answerValue: true },
    { ...Q.loanType, answerValue: "Small business" },
    { ...Q.amount, answerValue: "12,000,000" },
  ]),
  [MOCK_LEAD_IDS.karim]: buildAnswers(MOCK_LEAD_IDS.karim, daysAgo(2), [
    { ...Q.guarantee, answerValue: false },
    { ...Q.above21, answerValue: true },
    { ...Q.resident, answerValue: true },
    { ...Q.stableIncome, answerValue: true },
    { ...Q.income500k, answerValue: true },
    { ...Q.residency, answerValue: true },
    { ...Q.loanType, answerValue: "Personal loan" },
    { ...Q.amount, answerValue: "7,500,000" },
  ]),
  [MOCK_LEAD_IDS.zahra]: buildAnswers(MOCK_LEAD_IDS.zahra, hoursAgo(7), [
    { ...Q.guarantee, answerValue: false },
    { ...Q.above21, answerValue: true },
    { ...Q.resident, answerValue: true },
    { ...Q.stableIncome, answerValue: true },
    { ...Q.income500k, answerValue: false },
  ]),
  [MOCK_LEAD_IDS.tariq]: buildAnswers(MOCK_LEAD_IDS.tariq, hoursAgo(1), [
    { ...Q.guarantee, answerValue: true },
    { ...Q.above21, answerValue: true },
    { ...Q.resident, answerValue: true },
    { ...Q.stableIncome, answerValue: true },
  ]),
  [MOCK_LEAD_IDS.rania]: buildAnswers(MOCK_LEAD_IDS.rania, minutesAgo(150), [
    { ...Q.guarantee, answerValue: true },
    { ...Q.above21, answerValue: true },
  ]),
};

export function getMockFlowAnswers(leadId: string): FlowAnswerRow[] {
  return MOCK_FLOW_ANSWERS_BY_LEAD[leadId] ?? [];
}
