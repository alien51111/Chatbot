import type { GeneralSettingsResponse } from "@/features/settings/types/settingsTypes";
import { DEFAULT_BUSINESS_HOURS } from "@/features/settings/types/settingsTypes";
import { MOCK_COMPANY_ID } from "./shared";

export function getMockGeneralSettings(): GeneralSettingsResponse {
  return {
    companyId: MOCK_COMPANY_ID,
    settings: {
      companyName: "Vitas Iraq",
      logoUrl: "",
      timezone: "Asia/Baghdad",
      language: "en",
      businessHours: DEFAULT_BUSINESS_HOURS,
    },
  };
}
