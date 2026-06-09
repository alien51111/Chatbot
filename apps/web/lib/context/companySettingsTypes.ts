export interface CompanySettingsSnapshot {
  companyName: string;
  /** Display URL persisted as a **data URL** (or legacy empty string). Never persist `blob:` URLs. */
  companyLogo: string;
}

export interface CompanySettingsPersistence {
  load(): CompanySettingsSnapshot | null;
  save(snapshot: CompanySettingsSnapshot): void;
}

export const COMPANY_SETTINGS_STORAGE_KEY = "company-settings.v1";

export const DEFAULT_COMPANY_SETTINGS: CompanySettingsSnapshot = {
  companyName: "Vitas Microfinance",
  companyLogo: "",
};
