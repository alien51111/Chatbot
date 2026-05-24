"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { connectSocket } from "@/services/socket/client";
import { ensureValidAccessSession, meRequest } from "../services/authApi";
import { useAuthStore, waitForAuthHydration } from "../store/authStore";
import { isApiConfigured } from "@/services/api/client";
import styles from "./AuthGate.module.css";

const AUTH_ROUTES = new Set(["/login", "/signup", "/forgot-password"]);

export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const user = useAuthStore((state) => state.user);
  const refreshExpiresAt = useAuthStore((state) => state.refreshExpiresAt);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const [ready, setReady] = useState(false);

  const authed =
    Boolean(refreshToken && user) &&
    Boolean(refreshExpiresAt && Math.floor(Date.now() / 1000) < refreshExpiresAt);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await waitForAuthHydration();

      try {
        const session = await ensureValidAccessSession();
        if (!session || cancelled) {
          if (!session && !cancelled) clearSession();
          return;
        }

        const { user: freshUser } = await meRequest();
        if (!cancelled) {
          setSession({ ...session, user: freshUser });
          if (freshUser.companyId || !isApiConfigured()) {
            connectSocket(session.accessToken);
          }
        }
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSession, setSession]);

  useEffect(() => {
    if (!ready) return;

    const isAuthRoute = AUTH_ROUTES.has(pathname);

    if (isAuthRoute && authed) {
      router.replace("/dashboard");
      return;
    }

    if (!isAuthRoute && !authed) {
      router.replace("/login");
    }
  }, [ready, pathname, authed, router]);

  if (!ready) {
    return (
      <div className={styles.bootScreen} role="status" aria-live="polite">
        <div className={styles.bootSpinner} aria-hidden />
        <p className={styles.bootText}>Loading…</p>
      </div>
    );
  }

  const isAuthRoute = AUTH_ROUTES.has(pathname);

  if ((isAuthRoute && authed) || (!isAuthRoute && !authed)) {
    return (
      <div className={styles.bootScreen} role="status" aria-live="polite">
        <div className={styles.bootSpinner} aria-hidden />
      </div>
    );
  }

  return <>{children}</>;
}
