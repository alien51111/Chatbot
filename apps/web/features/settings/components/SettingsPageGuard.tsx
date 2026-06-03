"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCanAccessSettingsPage, useFeatureAccess } from "@/features/auth/hooks/useFeatureAccess";
import { firstAllowedSettingsPath, type SettingsSubPageId } from "@/lib/permissions";

export function SettingsPageGuard({
  page,
  children,
}: {
  page: SettingsSubPageId;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const allowed = useCanAccessSettingsPage(page);
  const access = useFeatureAccess();

  useEffect(() => {
    if (!allowed) {
      router.replace(firstAllowedSettingsPath(access));
    }
  }, [allowed, access, router]);

  if (!allowed) return null;
  return <>{children}</>;
}
