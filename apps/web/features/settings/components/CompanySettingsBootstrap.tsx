"use client";

import { useEffect } from "react";
import { useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { useGeneralSettingsQuery } from "../hooks/useSettingsMutations";

/** Keeps sidebar branding and workspace timezone in sync with saved company settings. */
export function CompanySettingsBootstrap() {
  const { data } = useGeneralSettingsQuery();
  const { setCompanyName, setCompanyLogoUrl, setWorkspaceTimezone } = useCompanySettings();

  useEffect(() => {
    if (!data?.settings) return;

    setCompanyName(data.settings.companyName);
    if (data.settings.logoUrl) {
      setCompanyLogoUrl(data.settings.logoUrl);
    }
    setWorkspaceTimezone(data.settings.timezone);
  }, [data, setCompanyLogoUrl, setCompanyName, setWorkspaceTimezone]);

  return null;
}
