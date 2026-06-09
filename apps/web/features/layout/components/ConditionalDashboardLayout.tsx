"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AuthGate } from "@/features/auth/components/AuthGate";
import DashboardLayout from "./DashboardLayout";

const AUTH_ROUTES = new Set(["/login", "/forgot-password", "/set-password", "/reset-password"]);

export default function ConditionalDashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = AUTH_ROUTES.has(pathname);

  if (isAuthRoute) {
    return <AuthGate>{children}</AuthGate>;
  }

  return (
    <AuthGate>
      <DashboardLayout>{children}</DashboardLayout>
    </AuthGate>
  );
}
