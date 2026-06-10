import type { KnowledgeDataset } from "@/features/chat/services/knowledgeBase";
import { daysAgo, hoursAgo } from "./shared";

/** AI knowledge datasets — the FAQ content the bot uses in AI Responses. */
export const MOCK_KNOWLEDGE_DATASETS: KnowledgeDataset[] = [
  {
    id: "mock-kb-faq-v1",
    name: "Vitas Loan FAQ",
    contentType: "FAQ",
    dataFormat: "Free Text",
    files: [],
    enabled: true,
    updatedAt: daysAgo(14),
    freeTextContent: `Vitas Iraq — Frequently Asked Questions

Q: What types of loans does Vitas offer?
A: Personal loans, small business loans, vehicle financing, and home improvement loans across our branches in Baghdad, Erbil, Basra, and Sulaymaniyah.

Q: What is the minimum monthly income to qualify?
A: Applicants need a stable monthly income of at least 500,000 IQD. Salaried, public sector, and self-employed applicants are all welcome.

Q: What age range is eligible?
A: Applicants must be between 25 and 55 years old.

Q: How long does the loan application take?
A: The automated Loan Application flow takes about 2 minutes on WhatsApp, Facebook, or Instagram. You will be asked yes/no questions about guarantee, age (21+), residency, and income.

Q: What documents are needed after applying?
A: National ID, salary certificate or business license, and proof of address. A guarantee (collateral) improves approval chances but is not always required.

Q: Which branches are open on Saturdays?
A: Baghdad Central and Erbil Main branches are open Saturday 9:00–14:00. Other branches follow weekday hours.`,
  },
  {
    id: "mock-kb-branches-v1",
    name: "Branch Directory",
    contentType: "Company Profile",
    dataFormat: "Structured Form",
    files: [],
    enabled: true,
    updatedAt: daysAgo(30),
    freeTextContent: "",
  },
  {
    id: "mock-kb-escalation-v1",
    name: "Escalation Playbook",
    contentType: "Workflow",
    dataFormat: "Plain Text",
    files: [],
    enabled: true,
    updatedAt: hoursAgo(48),
    freeTextContent:
      "When a customer raises a complaint or asks for a human agent, escalate to Customer Support. Assign priority to repeat document submissions and unresolved complaints within 2 hours.",
  },
];

export function getMockKnowledgeDatasets(): KnowledgeDataset[] {
  return MOCK_KNOWLEDGE_DATASETS;
}

export function findMockKnowledgeDataset(datasetId: string): KnowledgeDataset | undefined {
  return MOCK_KNOWLEDGE_DATASETS.find((d) => d.id === datasetId);
}

/** Simple keyword reply for the knowledge preview panel in demo mode. */
export function mockKnowledgePreviewReply(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("guarantee") || lower.includes("collateral")) {
    return "A guarantee (collateral) can strengthen your loan application. You will be asked during the application flow whether you have one — it is not always required but improves approval chances.";
  }
  if (lower.includes("age") || lower.includes("21")) {
    return "You must be above 21 years old to apply for a Vitas loan. This is checked during the automated application flow.";
  }
  if (lower.includes("income") || lower.includes("qualify")) {
    return "To pre-qualify for a Vitas loan, you need a stable monthly income of at least 500,000 IQD and to be between 25–55 years old.";
  }
  if (lower.includes("branch") || lower.includes("saturday")) {
    return "Baghdad Central and Erbil Main branches are open Saturday 9:00–14:00. Would you like the address for a specific branch?";
  }
  if (lower.includes("document")) {
    return "After pre-qualification you will need your national ID, salary certificate or business license, and proof of address.";
  }
  return "Thank you for contacting Vitas Iraq. I can help with loan types, eligibility, branch hours, and required documents. What would you like to know?";
}
