"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ar,
  en,
  LANGUAGE_STORAGE_KEY,
  type AppLocale,
  type TranslationKey,
} from "../i18n/translations";

export type TranslateParams = Record<string, string | number>;

export interface LanguageContextValue {
  locale: AppLocale;
  direction: "ltr" | "rtl";
  isRtl: boolean;
  isRehydrated: boolean;
  setLocale: (locale: AppLocale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey, params?: TranslateParams) => string;
  formatNumber: (value: number) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStoredLocale(): AppLocale | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === "en" || raw === "ar") return raw;
  } catch {
    /* ignore */
  }
  return null;
}

function applyDocumentLocale(locale: AppLocale) {
  const dir = locale === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.documentElement.setAttribute("data-language", locale);
}

function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("en");
  const [isRehydrated, setIsRehydrated] = useState(false);

  useEffect(() => {
    const stored = readStoredLocale();
    if (stored) setLocaleState(stored);
    setIsRehydrated(true);
  }, []);

  useEffect(() => {
    if (!isRehydrated) return;
    applyDocumentLocale(locale);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
    } catch {
      /* ignore */
    }
  }, [locale, isRehydrated]);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === "en" ? "ar" : "en"));
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslateParams) => {
      const catalog = locale === "ar" ? ar : en;
      const template = catalog[key] ?? en[key] ?? key;
      return interpolate(template, params);
    },
    [locale],
  );

  const formatNumber = useCallback(
    (value: number) => value.toLocaleString(locale === "ar" ? "ar-IQ" : "en-US"),
    [locale],
  );

  const direction: "ltr" | "rtl" = locale === "ar" ? "rtl" : "ltr";
  const isRtl = locale === "ar";

  const value = useMemo(
    () => ({
      locale,
      direction,
      isRtl,
      isRehydrated,
      setLocale,
      toggleLocale,
      t,
      formatNumber,
    }),
    [locale, direction, isRtl, isRehydrated, setLocale, toggleLocale, t, formatNumber],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
