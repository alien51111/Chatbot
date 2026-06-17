import type { ApiLead } from "@/features/qualifications/services/qualificationsApi";
import { MOCK_CONVERSATION_IDS, MOCK_CONVERSATIONS } from "./mockConversations";
import { daysAgo, hoursAgo, minutesAgo } from "./shared";

/**
 * Demo leads shown in the Qualifications tab.
 *
 * Every lead points at the conversation where the automated flow ran
 * (`conversationId`), uses the same customer name and channel, and its
 * flow answers live in `mockFlowAnswers.ts` keyed by lead id.
 *
 * Mirroring the real backend, only qualified leads carry
 * `metadata.profileFields` (collected at the end of the flow).
 */

export const MOCK_LEAD_IDS = {
  ahmed: "mock-lead-001",
  yasmin: "mock-lead-002",
  karim: "mock-lead-003",
  zahra: "mock-lead-004",
  tariq: "mock-lead-005",
  rania: "mock-lead-006",
} as const;

const C = MOCK_CONVERSATION_IDS;

export const MOCK_LEADS: ApiLead[] = [
  {
    id: MOCK_LEAD_IDS.ahmed,
    conversationId: C.aiAhmed,
    referenceCode: "VT-880101",
    fullName: "Ahmed Mahmoud",
    phone: "+964 750 555 1101",
    email: "ahmed.mahmoud@email.com",
    location: "Baghdad",
    branch: "Baghdad Central",
    region: "Baghdad",
    channel: "whatsapp",
    qualificationStatus: "qualified",
    loanType: "Personal loan",
    loanAmountIqd: 5_000_000,
    loanOfferAccepted: false,
    criteria: {},
    metadata: {
      internalNote: "Pre-qualified via WhatsApp loan application flow. Awaiting loan officer call.",
      profileFields: {
        has_guarantee: { questionText: "Do you have a guarantee (collateral) for the loan?", answer: "Yes" },
        above_21: { questionText: "Are you above 21 years old?", answer: "Yes" },
        iraqi_resident: { questionText: "Are you an Iraqi resident with a valid national ID?", answer: "Yes" },
        stable_income: { questionText: "Do you have stable employment or business income?", answer: "Yes — salaried (private sector)" },
        income_above_500k: { questionText: "Is your monthly income above 500,000 IQD?", answer: "Yes — ~950,000 IQD" },
        residency_over_1_year: { questionText: "Have you lived at your current address for more than 1 year?", answer: "Yes — 8 yrs, Baghdad" },
      },
    },
    createdAt: hoursAgo(1),
    updatedAt: hoursAgo(1),
  },
  {
    id: MOCK_LEAD_IDS.yasmin,
    conversationId: C.aiYasmin,
    referenceCode: "VT-880075",
    fullName: "Yasmin Omar",
    phone: "+964 751 555 1505",
    email: "yasmin.omar@email.com",
    location: "Erbil",
    branch: "Erbil Main",
    region: "Erbil",
    channel: "instagram",
    qualificationStatus: "qualified",
    loanType: "Small business",
    loanAmountIqd: 12_000_000,
    loanOfferAccepted: true,
    criteria: {},
    metadata: {
      internalNote: "Salon owner expanding her business. Offer accepted, documents in progress.",
      profileFields: {
        has_guarantee: { questionText: "Do you have a guarantee (collateral) for the loan?", answer: "Yes" },
        above_21: { questionText: "Are you above 21 years old?", answer: "Yes" },
        iraqi_resident: { questionText: "Are you an Iraqi resident with a valid national ID?", answer: "Yes" },
        stable_income: { questionText: "Do you have stable employment or business income?", answer: "Yes — self-employed (salon)" },
        income_above_500k: { questionText: "Is your monthly income above 500,000 IQD?", answer: "Yes — ~1,200,000 IQD" },
        residency_over_1_year: { questionText: "Have you lived at your current address for more than 1 year?", answer: "Yes — 5 yrs, Erbil" },
      },
    },
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
  {
    id: MOCK_LEAD_IDS.karim,
    conversationId: C.supKarim,
    referenceCode: "VT-879950",
    fullName: "Karim Mustafa",
    phone: "+964 772 555 0404",
    email: "karim.mustafa@email.com",
    location: "Baghdad",
    branch: "Baghdad Central",
    region: "Baghdad",
    channel: "whatsapp",
    qualificationStatus: "qualified",
    loanType: "Personal loan",
    loanAmountIqd: 7_500_000,
    loanOfferAccepted: true,
    criteria: {},
    metadata: {
      internalNote:
        "Loan disbursed. Customer confirmed receipt in support conversation handled by Lina Karimi.",
      profileFields: {
        has_guarantee: { questionText: "Do you have a guarantee (collateral) for the loan?", answer: "No" },
        above_21: { questionText: "Are you above 21 years old?", answer: "Yes" },
        iraqi_resident: { questionText: "Are you an Iraqi resident with a valid national ID?", answer: "Yes" },
        stable_income: { questionText: "Do you have stable employment or business income?", answer: "Yes — public sector" },
        income_above_500k: { questionText: "Is your monthly income above 500,000 IQD?", answer: "Yes — ~1,050,000 IQD" },
        residency_over_1_year: { questionText: "Have you lived at your current address for more than 1 year?", answer: "Yes — 12 yrs, Baghdad" },
      },
    },
    createdAt: daysAgo(2),
    updatedAt: daysAgo(1),
  },
  {
    id: MOCK_LEAD_IDS.zahra,
    conversationId: C.aiZahra,
    referenceCode: "VT-880012",
    fullName: "Zahra Hadi",
    phone: "+964 751 555 1303",
    email: "zahra.hadi@email.com",
    location: "Basra",
    branch: "Basra South",
    region: "Basra",
    channel: "facebook",
    qualificationStatus: "not_qualified",
    loanType: "Personal loan",
    loanAmountIqd: 3_000_000,
    loanOfferAccepted: false,
    criteria: {},
    metadata: {
      internalNote: "Did not qualify at condition check: 4 of 6 Yes answers (failed guarantee and income threshold).",
    },
    createdAt: hoursAgo(6),
    updatedAt: hoursAgo(6),
  },
  {
    id: MOCK_LEAD_IDS.tariq,
    conversationId: C.aiTariq,
    referenceCode: "VT-880108",
    fullName: "Tariq Saadi",
    phone: "+964 752 555 1404",
    email: "tariq.saadi@email.com",
    location: "Baghdad",
    branch: "—",
    region: "Baghdad",
    channel: "whatsapp",
    qualificationStatus: "pending",
    loanType: "Personal loan",
    loanAmountIqd: null,
    loanOfferAccepted: false,
    criteria: {},
    metadata: {
      internalNote: "Flow paused at stable employment question — customer unsure about employer confirmation.",
    },
    createdAt: minutesAgo(30),
    updatedAt: minutesAgo(30),
  },
  {
    id: MOCK_LEAD_IDS.rania,
    conversationId: C.aiRania,
    referenceCode: "VT-880095",
    fullName: "Rania Aziz",
    phone: "+964 753 555 1606",
    email: "rania.aziz@email.com",
    location: "Sulaymaniyah",
    branch: "Sulaymaniyah",
    region: "Sulaymaniyah",
    channel: "instagram",
    qualificationStatus: "pending",
    loanType: "Small business",
    loanAmountIqd: null,
    loanOfferAccepted: false,
    criteria: {},
    metadata: {
      internalNote:
        "Flow interrupted after age check — customer raised a complaint and was escalated to support (Omar Farouk). Resume once resolved.",
    },
    createdAt: hoursAgo(2),
    updatedAt: hoursAgo(2),
  },
];

let mockLeadsRuntime: ApiLead[] | null = null;

function runtimeLeads(): ApiLead[] {
  if (!mockLeadsRuntime) mockLeadsRuntime = [...MOCK_LEADS];
  return mockLeadsRuntime;
}

export type UpsertMockLeadInput = {
  fullName?: string;
  phone?: string | null;
  channel?: string;
};

export function upsertMockLeadFromConversation(
  conversationId: string,
  qualificationStatus: "qualified" | "not_qualified",
  overrides?: UpsertMockLeadInput,
): ApiLead {
  const leads = runtimeLeads();
  const conv = MOCK_CONVERSATIONS.find((c) => c.id === conversationId);
  const fullName = overrides?.fullName?.trim() || conv?.customerName?.trim() || "Unknown";
  const phone = overrides?.phone ?? conv?.customerRef ?? null;
  const channel = (overrides?.channel ?? conv?.channel ?? "whatsapp").toLowerCase();
  const now = new Date().toISOString();

  const existingIdx = leads.findIndex((lead) => lead.conversationId === conversationId);
  if (existingIdx >= 0) {
    const updated: ApiLead = {
      ...leads[existingIdx]!,
      fullName,
      phone,
      channel,
      qualificationStatus,
      updatedAt: now,
      metadata: {
        ...(leads[existingIdx]!.metadata ?? {}),
        markedFromInbox: true,
      },
    };
    leads[existingIdx] = updated;
    return updated;
  }

  const newLead: ApiLead = {
    id: `mock-lead-${Date.now()}`,
    conversationId,
    referenceCode: `VT-${Date.now().toString(36).toUpperCase()}`,
    fullName,
    phone,
    email: null,
    location: null,
    branch: null,
    region: null,
    channel,
    qualificationStatus,
    loanType: null,
    loanAmountIqd: null,
    loanOfferAccepted: false,
    criteria: {},
    metadata: { markedFromInbox: true },
    createdAt: now,
    updatedAt: now,
  };

  leads.unshift(newLead);
  return newLead;
}

export type MockLeadFilters = {
  qualificationStatus?: string;
  search?: string;
};

export function filterMockLeads(filters?: MockLeadFilters): ApiLead[] {
  return runtimeLeads().filter((lead) => {
    if (filters?.qualificationStatus && lead.qualificationStatus !== filters.qualificationStatus) {
      return false;
    }
    if (filters?.search) {
      const needle = filters.search.toLowerCase();
      const haystack = `${lead.fullName} ${lead.referenceCode} ${lead.phone ?? ""} ${lead.email ?? ""}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export function deleteMockLeads(leadIds: string[]): number {
  const ids = new Set(leadIds.filter(Boolean));
  if (ids.size === 0) return 0;

  const leads = runtimeLeads();
  const before = leads.length;
  mockLeadsRuntime = leads.filter((lead) => !ids.has(lead.id));
  return before - mockLeadsRuntime.length;
}
