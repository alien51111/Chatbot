"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import DashboardLayout from "./DashboardLayout";

const AUTH_ROUTES = new Set(["/login", "/signup", "/forgot-password"]);

export default function ConditionalDashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = AUTH_ROUTES.has(pathname);

  if (isAuthRoute) {
    return <>{children}</>;
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}
