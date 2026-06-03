import type { QueryClient } from "@tanstack/react-query";
import { fetchDashboardMetrics } from "@/features/dashboard/services/dashboardApi";
import { fetchGeneralSettings } from "@/features/settings/services/settingsApi";
import { isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";

/** Warm common queries after auth so the first dashboard paint is faster. */
export function prefetchAuthenticatedQueries(queryClient: QueryClient): void {
  if (!isTenantApiReady()) return;

  void queryClient.prefetchQuery({
    queryKey: queryKeys.dashboard.metrics("today"),
    queryFn: () => fetchDashboardMetrics("today"),
  });

  void queryClient.prefetchQuery({
    queryKey: queryKeys.settings.general,
    queryFn: fetchGeneralSettings,
  });
}
