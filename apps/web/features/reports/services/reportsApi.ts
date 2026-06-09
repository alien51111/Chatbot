"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import type { ReportFilters } from "./reportPanelData";

export type ReportTrend = {
  pct: number;
  up: boolean;
  label: string;
  positiveIsGood: boolean;
};

export type ReportKpiSnapshot = {
  totalConversations: number;
  totalTrend: ReportTrend;
  qualifiedLeads: number;
  qualifiedTrend: ReportTrend;
  conversionRatePct: number;
  conversionTrend: ReportTrend;
  acceptedLoans: number;
  avgResponseMin: number;
  avgResponseLabel: string;
  responseTrend: ReportTrend;
  resolutionRate: number;
};

export type ReportConversationBar = {
  label: string;
  labelFull: string;
  qualified: number;
  notQualified: number;
};

export type ReportConversionPoint = {
  label: string;
  labelFull: string;
  pct: number;
  assessed: number;
  qualified: number;
};

export type ReportChannelPerformanceRow = {
  channel: string;
  conversations: number;
  qualified: number;
  qualRatePct: number;
};

export type ReportGeographicRow = {
  label: string;
  qualified: number;
  assessed: number;
  qualRatePct: number;
};

export type ReportAgentRow = {
  agent: string;
  conversations: number;
  resolved: number;
  escalated: number;
  qualificationRatePct: number;
  avgResponseMin: number;
  avgResponseLabel: string;
  statusLabel: string;
  statusTone: "top" | "ok" | "warn" | "bad";
};

export type ReportPdfChannelCard = {
  channel: string;
  dotRgb: [number, number, number];
  conversations: number;
  qualified: number;
  qualRatePct: number;
  avgResponseLabel: string;
};

export type ReportVolumePoint = {
  label: string;
  labelFull: string;
  conversations: number;
};

export type ReportFunnelStageKey = "entered" | "completed" | "qualified" | "loanAccepted";

export type ReportPdfFunnelRow = {
  stageKey: ReportFunnelStageKey;
  stage: string;
  whatsapp: number;
  facebook: number;
  instagram: number;
  total: number;
  pctDisplay: string;
};

export type ReportsSnapshot = {
  filters: ReportFilters;
  rangeLabel: string;
  filterChips: string;
  kpi: ReportKpiSnapshot;
  conversationBars: ReportConversationBar[];
  conversionLine: ReportConversionPoint[];
  volumeSeries: ReportVolumePoint[];
  funnel: {
    assessed: number;
    qualified: number;
    notQualified: number;
    pending: number;
    offerAccepted: number;
  };
  channelPerformance: ReportChannelPerformanceRow[];
  geographic: {
    byBranch: ReportGeographicRow[];
    byRegion: ReportGeographicRow[];
    totalQualified: number;
    totalAssessed: number;
  };
  agentRows: ReportAgentRow[];
  pdfChannelCards: ReportPdfChannelCard[];
  peakHoursHeatmap: { grid: number[][]; max: number };
  qualificationFunnel: ReportPdfFunnelRow[];
  generatedAt: string;
};

export type ReportsSnapshotResponse = {
  report: ReportsSnapshot;
};

function isApiEnabled() {
  return isTenantApiReady();
}

function filtersToQuery(filters: ReportFilters): string {
  const query = new URLSearchParams({
    start: filters.startISO,
    end: filters.endISO,
    channel: filters.channel,
  });
  return query.toString();
}

export async function fetchReportsSnapshot(
  filters: ReportFilters,
): Promise<ReportsSnapshotResponse> {
  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<ReportsSnapshotResponse>(`/analytics/reports?${filtersToQuery(filters)}`);
}

export function useReportsSnapshotQuery(filters: ReportFilters) {
  return useQuery({
    queryKey: queryKeys.reports.snapshot(filters as unknown as Record<string, unknown>),
    queryFn: () => fetchReportsSnapshot(filters),
    enabled: isApiEnabled(),
  });
}

export { isApiEnabled as isReportsApiEnabled };
