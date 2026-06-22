import { useMemo } from "react";

import { useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { isMockDataEnabled } from "@/lib/mockData/mockMode";

/** Hardcoded display branding while demo/mock data mode is active. */
export const MOCK_BRAND_COMPANY_NAME = "Vitas";
export const MOCK_BRAND_LOGO_PATH = "/logo.png";

export type DisplayBranding = {
  companyName: string;
  companyLogo: string;
};

export function resolveDisplayBranding(
  context: Pick<DisplayBranding, "companyName" | "companyLogo">,
): DisplayBranding {
  if (isMockDataEnabled()) {
    return {
      companyName: MOCK_BRAND_COMPANY_NAME,
      companyLogo: MOCK_BRAND_LOGO_PATH,
    };
  }

  return {
    companyName: context.companyName,
    companyLogo: context.companyLogo,
  };
}

/** Branding shown in chrome (sidebar, settings preview) — decoupled from editable form state in mock mode. */
export function useDisplayBranding(): DisplayBranding {
  const { companyName, companyLogo } = useCompanySettings();

  return useMemo(
    () => resolveDisplayBranding({ companyName, companyLogo }),
    [companyName, companyLogo],
  );
}
