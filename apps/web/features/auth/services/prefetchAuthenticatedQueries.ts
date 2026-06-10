import type { QueryClient } from "@tanstack/react-query";
import { fetchDashboardMetrics } from "@/features/dashboard/services/dashboardApi";
import { fetchGeneralSettings } from "@/features/settings/services/settingsApi";
import { isTenantApiReady } from "@/services/api/client";
import { isMockDataEnabled } from "@/lib/mockData";
import { queryKeys } from "@/services/api/queryKeys";

/** Warm common queries after auth so the first dashboard paint is faster. */
export function prefetchAuthenticatedQueries(queryClient: QueryClient): void {
  if (!isMockDataEnabled() && !isTenantApiReady()) return;

  void queryClient.prefetchQuery({
    queryKey: queryKeys.dashboard.metrics("lastMonth"),
    queryFn: () => fetchDashboardMetrics("lastMonth"),
  });

  void queryClient.prefetchQuery({
    queryKey: queryKeys.settings.general,
    queryFn: fetchGeneralSettings,
  });
}
