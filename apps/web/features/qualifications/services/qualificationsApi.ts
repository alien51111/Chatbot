"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import type { FlowAnswerRecord } from "@/lib/flowAnswersStore";
import type { QualificationPayload } from "@/features/automated-flows/types/flowTypes";

function isApiEnabled() {
  return isTenantApiReady();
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

export type LeadsListParams = {
  limit?: number;
  offset?: number;
  qualificationStatus?: string;
  search?: string;
};

export type LeadsListResponse = {
  leads: ApiLead[];
  total: number;
};

export async function fetchLeads(params?: LeadsListParams): Promise<LeadsListResponse> {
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

function mapNodeType(raw: string | null): FlowAnswerRecord["nodeType"] {
  if (raw === "questionYesNo" || raw === "questionFreeText" || raw === "questionMultipleChoice") {
    return raw;
  }
  return "questionFreeText";
}

export function mapFlowAnswerRows(rows: FlowAnswerRow[]): FlowAnswerRecord[] {
  return rows.map((row) => ({
    questionText: row.questionText,
    answer: row.answerValue,
    flowName: row.nodeType ?? "Automated Flow",
    nodeType: mapNodeType(row.nodeType),
    answeredAt: row.createdAt,
  }));
}

export function useLeadsQuery(params?: LeadsListParams) {
  return useQuery({
    queryKey: queryKeys.qualifications.applicants({
      limit: String(params?.limit ?? 100),
      offset: String(params?.offset ?? 0),
      qualificationStatus: params?.qualificationStatus ?? "",
      search: params?.search ?? "",
    }),
    queryFn: () => fetchLeads(params),
    enabled: isApiEnabled(),
  });
}

export function useLeadFlowAnswersQuery(leadId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.qualifications.flowAnswers(leadId ?? ""),
    queryFn: () => fetchLeadFlowAnswers(leadId!),
    enabled: isApiEnabled() && Boolean(leadId),
  });
}

export { isApiEnabled as isQualificationsApiEnabled };
