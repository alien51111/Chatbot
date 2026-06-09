import type { ApiLead } from "./qualificationsApi";
import type { Applicant, Channel, Status } from "./qualificationApplicants";
import { criteriaRowsFrom, makeApplicant } from "./qualificationApplicants";

function mapChannel(raw: string): Channel {
  const c = raw.toLowerCase();
  if (c === "whatsapp") return "WhatsApp";
  if (c === "facebook" || c === "messenger") return "Facebook";
  if (c === "instagram") return "Instagram";
  if (c === "website") return "Website";
  return "App";
}

function mapStatus(raw: string): Status {
  if (raw === "qualified") return "Qualified";
  if (raw === "not_qualified") return "Not Qualified";
  return "Pending";
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const EMPTY_CRITERIA = {
  employmentStatus: { pass: false, value: "—" },
  monthlyIncome: { pass: false, value: "—" },
  age: { pass: false, value: "—" },
  residency: { pass: false, value: "—" },
};

export function mapLeadToApplicant(lead: ApiLead, index: number): Applicant {
  const profileFields =
    (lead.metadata?.profileFields as Record<string, { questionText?: string; answer?: unknown }>) ??
    {};

  const criteriaRows = Object.entries(profileFields).map(([key, field]) => ({
    rule: field.questionText || key,
    pass: true,
    value: String(field.answer ?? "—"),
  }));

  const base = makeApplicant({
    id: index + 1,
    name: lead.fullName,
    phone: lead.phone ?? "—",
    email: lead.email ?? "—",
    location: lead.location ?? "—",
    branch: lead.branch ?? "—",
    channel: mapChannel(lead.channel),
    status: mapStatus(lead.qualificationStatus),
    timeAgo: timeAgo(lead.createdAt),
    conversationRef: lead.referenceCode,
    internalNote:
      typeof lead.metadata?.internalNote === "string" ? lead.metadata.internalNote : "",
    loanType: lead.loanType ?? "—",
    loanOfferAccepted: lead.loanOfferAccepted,
    amountIQD: lead.loanAmountIqd ? `${lead.loanAmountIqd.toLocaleString()} IQD` : "—",
    criteria: EMPTY_CRITERIA,
  });

  const withLead = { ...base, leadId: lead.id, createdAt: lead.createdAt };

  if (criteriaRows.length > 0) {
    return { ...withLead, criteriaRows };
  }

  return { ...withLead, criteriaRows: criteriaRowsFrom(EMPTY_CRITERIA) };
}
