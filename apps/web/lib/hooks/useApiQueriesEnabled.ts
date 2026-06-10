"use client";

import { useAuthStore } from "@/features/auth/store/authStore";
import { isApiConfigured } from "@/services/api/client";
import { isMockDataEnabled } from "@/lib/mockData/mockMode";

/**
 * Reactive gate for React Query `enabled` flags.
 * Subscribes to auth state so live API queries start after session hydration.
 */
export function useApiQueriesEnabled(): boolean {
  const accessToken = useAuthStore((state) => state.accessToken);
  const companyId = useAuthStore((state) => state.user?.companyId);

  if (isMockDataEnabled()) return true;
  if (!isApiConfigured()) return false;
  return Boolean(accessToken && companyId);
}
