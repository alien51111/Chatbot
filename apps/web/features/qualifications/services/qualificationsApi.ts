import { apiFetch, getApiBaseUrl } from "@/services/api/client";
import type { QualificationPayload } from "@/features/automated-flows/types/flowTypes";

function isApiEnabled() {
  return Boolean(getApiBaseUrl());
}

export async function submitQualification(payload: QualificationPayload): Promise<void> {
  if (!isApiEnabled()) {
    // eslint-disable-next-line no-console
    console.log("[submitQualification:offline]", payload);
    return;
  }

  await apiFetch("/automation/qualifications/submit", {
    method: "POST",
    body: JSON.stringify({
      flowId: payload.flowId,
      qualified: payload.qualified,
      answers: payload.answers,
      profileFields: payload.qualified ? payload.profileFields : undefined,
      branchChosen: payload.qualified ? payload.branchChosen : undefined,
      transferredToSupport: !payload.qualified ? payload.transferredToSupport : undefined,
    }),
  });
}

export type ApiLead = {
  id: string;
  conversationId: string | null;
  referenceCode: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  location: string | null;
  branch: string | null;
  region: string | null;
  channel: string;
  qualificationStatus: string;
  loanType: string | null;
  loanAmountIqd: number | null;
  loanOfferAccepted: boolean;
  criteria: Record<string, unknown>;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type FlowAnswerRow = {
  id: string;
  questionKey: string;
  questionText: string;
  answerValue: unknown;
  nodeType: string | null;
  createdAt: string;
};

export async function fetchLeads(params?: {
  limit?: number;
  offset?: number;
  qualificationStatus?: string;
  search?: string;
}): Promise<{ leads: ApiLead[]; total: number }> {
  if (!isApiEnabled()) {
    return { leads: [], total: 0 };
  }

  const query = new URLSearchParams();
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));
  if (params?.qualificationStatus) query.set("qualificationStatus", params.qualificationStatus);
  if (params?.search) query.set("search", params.search);

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiFetch(`/leads${suffix}`);
}

export async function fetchLeadFlowAnswers(leadId: string): Promise<{ answers: FlowAnswerRow[] }> {
  if (!isApiEnabled()) {
    return { answers: [] };
  }
  return apiFetch(`/leads/${leadId}/flow-answers`);
}

export { isApiEnabled as isQualificationsApiEnabled };
