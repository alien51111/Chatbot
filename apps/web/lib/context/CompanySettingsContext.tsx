"use client";

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  CompanySettingsPersistence,
  CompanySettingsSnapshot,
} from "./companySettingsTypes";
import { getDefaultWorkspaceTimezone } from "@/lib/datetime/formatInTimeZone";
import {
  COMPANY_SETTINGS_STORAGE_KEY,
  DEFAULT_COMPANY_SETTINGS,
} from "./companySettingsTypes";
import { createLocalStorageCompanySettingsPersistence } from "@/features/settings/services/companySettingsPersistence";

export interface CompanySettingsContextValue {
  /** `true` after the first client-side restore from persistence. */
  isRehydrated: boolean;
  companyName: string;
  /** Resolved preview URL (`blob:` while uploading, persisted `data:`, otherwise `""`). */
  companyLogo: string;
  workspaceTimezone: string;
  setCompanyName: (next: string) => void;
  setCompanyLogoFromFile: (file: File | null) => void;
  setCompanyLogoUrl: (url: string) => void;
  setWorkspaceTimezone: (timezone: string) => void;
  clearCompanyLogo: () => void;
}

const noopCompanySettingsPersistence: CompanySettingsPersistence = {
  load: () => null,
  save: () => {},
};

const CompanySettingsContext = createContext<CompanySettingsContextValue | null>(
  null,
);

export function firstGraphicLetter(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return "V";
  }

  const chars = [...trimmed];
  const letter = chars[0];
  return letter ?? "V";
}

function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error("Unable to read image file."));
    };

    reader.onload = () => {
      const result = reader.result;

      if (typeof result !== "string") {
        reject(new Error("Unable to read image file."));
        return;
      }

      resolve(result);
    };

    reader.readAsDataURL(file);
  });
}

export interface CompanySettingsProviderProps {
  children: React.ReactNode;
  /**
   * Plug in API-backed persistence later without changing consuming components (swap `localStorage` for network).
   */
  persistence?: CompanySettingsPersistence | null;
}

export function CompanySettingsProvider({
  children,
  persistence: persistenceProp,
}: CompanySettingsProviderProps) {
  const persistence = useMemo<CompanySettingsPersistence>(() => {
    if (persistenceProp === undefined) {
      return createLocalStorageCompanySettingsPersistence(COMPANY_SETTINGS_STORAGE_KEY);
    }

    return persistenceProp ?? noopCompanySettingsPersistence;
  }, [persistenceProp]);

  const [companyName, setCompanyNameState] = useState(
    DEFAULT_COMPANY_SETTINGS.companyName,
  );

  const [persistedLogo, setPersistedLogoState] = useState(
    DEFAULT_COMPANY_SETTINGS.companyLogo,
  );

  const [workspaceTimezone, setWorkspaceTimezoneState] = useState(
    getDefaultWorkspaceTimezone(),
  );

  const [ephemeralBlobUrl, setEphemeralBlobUrl] = useState<string | null>(
    null,
  );

  const [isRehydrated, setIsRehydrated] = useState(false);

  /** Invalidates stale async completion when new uploads/changes overlap. */
  const uploadGenerationRef = useRef(0);

  useEffect(() => {
    const snapshot =
      persistence.load() ??
      ({
        companyName: DEFAULT_COMPANY_SETTINGS.companyName,
        companyLogo: DEFAULT_COMPANY_SETTINGS.companyLogo,
      } satisfies CompanySettingsSnapshot);

    startTransition(() => {
      setCompanyNameState(snapshot.companyName);
      setPersistedLogoState(snapshot.companyLogo);

      setEphemeralBlobUrl(null);
      setIsRehydrated(true);
    });
  }, [persistence]);

  const snapshot = useMemo<CompanySettingsSnapshot>(
    () => ({
      companyName,
      companyLogo: persistedLogo,
    }),
    [companyName, persistedLogo],
  );

  useEffect(() => {
    if (!isRehydrated) {
      return;
    }

    persistence.save(snapshot);
  }, [isRehydrated, persistence, snapshot]);

  useEffect(() => {
    const current = ephemeralBlobUrl;
    if (!current?.startsWith("blob:")) {
      return;
    }

    return () => {
      URL.revokeObjectURL(current);
    };
  }, [ephemeralBlobUrl]);

  const companyLogoDisplay = ephemeralBlobUrl ?? persistedLogo;

  const invalidateInFlightLogoWork = useCallback(() => {
    uploadGenerationRef.current += 1;
  }, []);

  const setCompanyName = useCallback((next: string) => {
    setCompanyNameState(next);
  }, []);

  const clearCompanyLogo = useCallback(() => {
    invalidateInFlightLogoWork();
    setEphemeralBlobUrl(null);
    setPersistedLogoState("");
  }, [invalidateInFlightLogoWork]);

  const setCompanyLogoFromFile = useCallback(
    (file: File | null) => {
      if (!file) {
        clearCompanyLogo();
        return;
      }

      invalidateInFlightLogoWork();

      const generation = uploadGenerationRef.current;
      const objectUrl = URL.createObjectURL(file);

      setEphemeralBlobUrl(objectUrl);

      readImageFileAsDataUrl(file)
        .then((dataUrl) => {
          if (generation !== uploadGenerationRef.current) {
            URL.revokeObjectURL(objectUrl);
            return;
          }

          setPersistedLogoState(dataUrl);
          setEphemeralBlobUrl(null);
        })
        .catch(() => {
          if (generation !== uploadGenerationRef.current) {
            URL.revokeObjectURL(objectUrl);
            return;
          }

          setEphemeralBlobUrl(null);
        });
    },
    [clearCompanyLogo, invalidateInFlightLogoWork],
  );

  const setCompanyLogoUrl = useCallback((url: string) => {
    invalidateInFlightLogoWork();
    setEphemeralBlobUrl(null);
    setPersistedLogoState(url);
  }, [invalidateInFlightLogoWork]);

  const setWorkspaceTimezone = useCallback((timezone: string) => {
    setWorkspaceTimezoneState(timezone || getDefaultWorkspaceTimezone());
  }, []);

  const value = useMemo<CompanySettingsContextValue>(() => {
    return {
      isRehydrated,
      companyName,
      companyLogo: companyLogoDisplay,
      workspaceTimezone,
      setCompanyName,
      setCompanyLogoFromFile,
      setCompanyLogoUrl,
      setWorkspaceTimezone,
      clearCompanyLogo,
    };
  }, [
    clearCompanyLogo,
    companyLogoDisplay,
    companyName,
    isRehydrated,
    setCompanyLogoFromFile,
    setCompanyLogoUrl,
    setCompanyName,
    setWorkspaceTimezone,
    workspaceTimezone,
  ]);

  return (
    <CompanySettingsContext.Provider value={value}>
      {children}
    </CompanySettingsContext.Provider>
  );
}

export function useCompanySettings(): CompanySettingsContextValue {
  const ctx = useContext(CompanySettingsContext);

  if (!ctx) {
    throw new Error("useCompanySettings must be used within a CompanySettingsProvider.");
  }

  return ctx;
}
