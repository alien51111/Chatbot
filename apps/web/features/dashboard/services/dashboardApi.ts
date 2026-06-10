"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import { getMockDashboardMetrics, isMockDataEnabled } from "@/lib/mockData";

export type DashboardPeriod = "today" | "lastWeek" | "lastMonth" | "lastThreeMonths";

export const PERIOD_ORDER: DashboardPeriod[] = ["today", "lastWeek", "lastMonth", "lastThreeMonths"];

export type DashboardChannelMetric = {
  label: string;
  val: number;
};

export type DashboardRecentActivity = {
  name: string;
  snippet: string;
  time: string;
  status: "qualified" | "pending" | "escalated";
};

export type DashboardAreaDaySample = {
  day: string;
  wa: number;
  fb: number;
  insta: number;
};

export type DashboardMetrics = {
  period: DashboardPeriod;
  conversations: number;
  qualified: number;
  notQualified: number;
  pending: number;
  avgResponseMin: number;
  openComplaints: number;
  channels: DashboardChannelMetric[];
  recentActivity: DashboardRecentActivity[];
  areaDaySamples: DashboardAreaDaySample[];
};

export type DashboardMetricsResponse = {
  metrics: DashboardMetrics;
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

export async function fetchDashboardMetrics(
  period: DashboardPeriod = "lastMonth",
): Promise<DashboardMetricsResponse> {
  if (isMockDataEnabled()) {
    return { metrics: getMockDashboardMetrics(period) };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  const query = new URLSearchParams({ period });
  return apiFetch<DashboardMetricsResponse>(`/analytics/dashboard?${query.toString()}`);
}

export function useDashboardMetricsQuery(period: DashboardPeriod = "lastMonth") {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.dashboard.metrics(period),
    queryFn: () => fetchDashboardMetrics(period),
    enabled: apiEnabled,
  });
}

export { isApiEnabled as isDashboardApiEnabled };

export function emptyDashboardMetrics(period: DashboardPeriod): DashboardMetrics {
  return {
    period,
    conversations: 0,
    qualified: 0,
    notQualified: 0,
    pending: 0,
    avgResponseMin: 0,
    openComplaints: 0,
    channels: [
      { label: "Facebook", val: 0 },
      { label: "Instagram", val: 0 },
      { label: "WhatsApp", val: 0 },
    ],
    recentActivity: [],
    areaDaySamples: Array.from({ length: 7 }, (_, i) => ({
      day: `S${7 - i}`,
      wa: 0,
      fb: 0,
      insta: 0,
    })),
  };
}
