"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { connectSocket } from "@/services/socket/client";
import { ensureValidAccessSession, meRequest } from "../services/authApi";
import { prefetchAuthenticatedQueries } from "../services/prefetchAuthenticatedQueries";
import { useAuthStore, waitForAuthHydration } from "../store/authStore";
import { isApiConfigured } from "@/services/api/client";
import styles from "./AuthGate.module.css";

const AUTH_ROUTES = new Set(["/login", "/forgot-password", "/set-password", "/reset-password"]);

function hasValidLocalSession(
  refreshToken: string | null,
  user: ReturnType<typeof useAuthStore.getState>["user"],
  refreshExpiresAt: number | null,
): boolean {
  return (
    Boolean(refreshToken && user) &&
    Boolean(refreshExpiresAt && Math.floor(Date.now() / 1000) < refreshExpiresAt)
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const user = useAuthStore((state) => state.user);
  const refreshExpiresAt = useAuthStore((state) => state.refreshExpiresAt);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const [hydrated, setHydrated] = useState(false);

  const isAuthRoute = AUTH_ROUTES.has(pathname);
  const authed = hasValidLocalSession(refreshToken, user, refreshExpiresAt);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await waitForAuthHydration();
      if (cancelled) return;

      setHydrated(true);

      const state = useAuthStore.getState();
      if (!state.refreshToken || state.isRefreshTokenExpired()) {
        if (!cancelled) clearSession();
        return;
      }

      try {
        const session = await ensureValidAccessSession();
        if (!session || cancelled) {
          if (!session && !cancelled) clearSession();
          return;
        }

        const currentUser = useAuthStore.getState().user;
        const needsFreshProfile =
          isApiConfigured() && Boolean(session.accessToken) && !currentUser?.companyId;

        if (needsFreshProfile) {
          const { user: freshUser } = await meRequest();
          if (!cancelled) {
            setSession({ ...session, user: freshUser });
          }
        }

        if (!cancelled) {
          prefetchAuthenticatedQueries(queryClient);
          const token = useAuthStore.getState().accessToken ?? session.accessToken;
          queueMicrotask(() => {
            connectSocket(token);
          });
        }
      } catch {
        if (!cancelled) clearSession();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSession, queryClient, setSession]);

  useEffect(() => {
    if (!hydrated) return;

    if (isAuthRoute && authed) {
      router.replace("/dashboard");
      return;
    }

    if (!isAuthRoute && !authed) {
      router.replace("/login");
    }
  }, [hydrated, isAuthRoute, authed, router]);

  if (!hydrated) {
    return (
      <div className={styles.bootScreen} role="status" aria-live="polite">
        <div className={styles.bootSpinner} aria-hidden />
        <p className={styles.bootText}>Loading…</p>
      </div>
    );
  }

  if ((isAuthRoute && authed) || (!isAuthRoute && !authed)) {
    return (
      <div className={styles.bootScreen} role="status" aria-live="polite">
        <div className={styles.bootSpinner} aria-hidden />
      </div>
    );
  }

  return <>{children}</>;
}
