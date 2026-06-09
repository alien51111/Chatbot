import type {
  CompanySettingsPersistence,
  CompanySettingsSnapshot,
} from "@/lib/context/companySettingsTypes";

/** localStorage-backed persistence; swap for an API-backed implementation later without changing callers. */
export function createLocalStorageCompanySettingsPersistence(
  storageKey: string,
): CompanySettingsPersistence {
  return {
    load(): CompanySettingsSnapshot | null {
      if (typeof window === "undefined") {
        return null;
      }

      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw || raw.trim() === "") {
          return null;
        }

        const parsed: unknown = JSON.parse(raw);

        if (!parsed || typeof parsed !== "object") {
          return null;
        }

        const rec = parsed as Record<string, unknown>;
        const version = rec.v;

        if (version !== 1) {
          return null;
        }

        const companyName =
          typeof rec.companyName === "string" ? rec.companyName : "";
        const companyLogo =
          typeof rec.companyLogo === "string" ? rec.companyLogo : "";

        return {
          companyName,
          companyLogo,
        };
      } catch {
        return null;
      }
    },

    save(snapshot: CompanySettingsSnapshot): void {
      if (typeof window === "undefined") {
        return;
      }

      try {
        const payload = {
          v: 1 as const,
          companyName: snapshot.companyName,
          companyLogo: snapshot.companyLogo,
        };
        window.localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // QuotaExceeded / private mode — ignore; in-memory UI still updates.
      }
    },
  };
}
