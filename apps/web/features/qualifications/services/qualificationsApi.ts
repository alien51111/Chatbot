"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { getMockFlowAnswers } from "@/lib/mockData/mockFlowAnswers";
import { filterMockLeads } from "@/lib/mockData/mockLeads";
import { assertMockWritesAllowed, isMockDataEnabled } from "@/lib/mockData/mockMode";
import type { FlowAnswerRecord } from "@/lib/flowAnswersStore";
import type { QualificationPayload } from "@/features/automated-flows/types/flowTypes";
import type { Applicant, Channel, Status } from "./qualificationApplicants";

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

export async function submitQualification(payload: QualificationPayload): Promise<void> {
  if (isMockDataEnabled() || !isTenantApiReady()) {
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
  if (isMockDataEnabled()) {
    const leads = filterMockLeads(params);
    return { leads, total: leads.length };
  }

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
  if (isMockDataEnabled()) {
    return { answers: getMockFlowAnswers(leadId) };
  }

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
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.qualifications.applicants({
      limit: String(params?.limit ?? 100),
      offset: String(params?.offset ?? 0),
      qualificationStatus: params?.qualificationStatus ?? "",
      search: params?.search ?? "",
    }),
    queryFn: () => fetchLeads(params),
    enabled: apiEnabled,
  });
}

export function useLeadFlowAnswersQuery(leadId: string | null | undefined) {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.qualifications.flowAnswers(leadId ?? ""),
    queryFn: () => fetchLeadFlowAnswers(leadId!),
    enabled: apiEnabled && Boolean(leadId),
  });
}

export function statusToApi(status: Status): string {
  if (status === "Qualified") return "qualified";
  if (status === "Not Qualified") return "not_qualified";
  return "pending";
}

export function channelToApi(channel: Channel): string {
  return channel.toLowerCase();
}

export function patchToApplicantPartial(payload: UpdateLeadPayload): Partial<Applicant> {
  const out: Partial<Applicant> = {};
  if (payload.fullName !== undefined) out.name = payload.fullName;
  if (payload.phone !== undefined) out.phone = payload.phone ?? "—";
  if (payload.branch !== undefined) out.branch = payload.branch;
  if (payload.referenceCode !== undefined) out.conversationRef = payload.referenceCode;
  if (payload.internalNote !== undefined) out.internalNote = payload.internalNote;
  if (payload.qualificationStatus !== undefined) {
    if (payload.qualificationStatus === "qualified") out.status = "Qualified";
    else if (payload.qualificationStatus === "not_qualified") out.status = "Not Qualified";
    else out.status = "Pending";
  }
  if (payload.channel !== undefined) {
    const c = payload.channel.toLowerCase();
    if (c === "whatsapp") out.channel = "WhatsApp";
    else if (c === "facebook") out.channel = "Facebook";
    else if (c === "instagram") out.channel = "Instagram";
    else if (c === "website") out.channel = "Website";
    else out.channel = "App";
  }
  return out;
}

export type UpdateLeadPayload = {
  fullName?: string;
  phone?: string | null;
  branch?: string;
  channel?: string;
  qualificationStatus?: string;
  referenceCode?: string;
  internalNote?: string;
};

export async function updateLead(leadId: string, payload: UpdateLeadPayload): Promise<{ lead: ApiLead }> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }
  return apiFetch(`/leads/${leadId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function useUpdateLeadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, payload }: { leadId: string; payload: UpdateLeadPayload }) =>
      updateLead(leadId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.qualifications.all });
    },
  });
}

export async function deleteLeads(leadIds: string[]): Promise<{ deleted: number }> {
  assertMockWritesAllowed();

  const uniqueIds = [...new Set(leadIds.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return { deleted: 0 };
  }

  if (isMockDataEnabled()) {
    const { deleteMockLeads } = await import("@/lib/mockData/mockLeads");
    return { deleted: deleteMockLeads(uniqueIds) };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  if (uniqueIds.length === 1) {
    await apiFetch(`/leads/${uniqueIds[0]}`, { method: "DELETE" });
    return { deleted: 1 };
  }

  return apiFetch("/leads/bulk-delete", {
    method: "POST",
    body: JSON.stringify({ ids: uniqueIds }),
  });
}

export function useDeleteLeadsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leadIds: string[]) => deleteLeads(leadIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.qualifications.all });
    },
  });
}

export type UpsertQualificationFromConversationPayload = {
  qualificationStatus: "qualified" | "not_qualified";
  fullName?: string;
  phone?: string | null;
  channel?: string;
};

export async function upsertQualificationFromConversation(
  conversationId: string,
  payload: UpsertQualificationFromConversationPayload,
): Promise<{ lead: ApiLead }> {
  if (isMockDataEnabled()) {
    const { upsertMockLeadFromConversation } = await import("@/lib/mockData/mockLeads");
    return {
      lead: upsertMockLeadFromConversation(conversationId, payload.qualificationStatus, {
        fullName: payload.fullName,
        phone: payload.phone,
        channel: payload.channel,
      }),
    };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch(`/conversations/${conversationId}/qualification`, {
    method: "POST",
    body: JSON.stringify({ qualificationStatus: payload.qualificationStatus }),
  });
}

export function useUpsertQualificationFromConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      payload,
    }: {
      conversationId: string;
      payload: UpsertQualificationFromConversationPayload;
    }) => upsertQualificationFromConversation(conversationId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.qualifications.all });
    },
  });
}

export { isApiEnabled as isQualificationsApiEnabled };
