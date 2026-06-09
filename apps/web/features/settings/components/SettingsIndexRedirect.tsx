"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFeatureAccess } from "@/features/auth/hooks/useFeatureAccess";
import { firstAllowedSettingsPath } from "@/lib/permissions";

export default function SettingsIndexRedirect() {
  const router = useRouter();
  const access = useFeatureAccess();

  useEffect(() => {
    router.replace(firstAllowedSettingsPath(access));
  }, [access, router]);

  return null;
}
