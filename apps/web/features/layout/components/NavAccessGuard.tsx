"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useFeatureAccess } from "@/features/auth/hooks/useFeatureAccess";
import { canAccessNav, firstAllowedNavPath, navItemForPath } from "@/lib/permissions";

export function NavAccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const access = useFeatureAccess();
  const navItem = navItemForPath(pathname);
  const allowed = navItem ? canAccessNav(access, navItem) : true;

  useEffect(() => {
    if (navItem && !allowed) {
      router.replace(firstAllowedNavPath(access));
    }
  }, [navItem, allowed, access, router]);

  if (navItem && !allowed) return null;
  return <>{children}</>;
}
