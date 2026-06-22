"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import styles from "./GeneralSettingsPage.module.css";
import { ChevronDownIcon, UploadCloudIcon } from "@/components/icons";
import { firstGraphicLetter, useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { useDisplayBranding } from "@/lib/branding/mockDisplayBranding";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useTransientMessage } from "@/lib/hooks/useTransientMessage";
import { isMockDataEnabled } from "@/lib/mockData";
import PageToast from "@/features/layout/components/PageToast";
import { DAY_KEYS, type AppLocale } from "@/lib/i18n/translations";
import {
  useGeneralSettingsQuery,
  useUpdateGeneralSettingsMutation,
} from "../hooks/useSettingsMutations";
import {
  DEFAULT_BUSINESS_HOURS,
  TIMEZONE_OPTIONS,
  type BusinessHourDay,
} from "../types/settingsTypes";

const TIME_OPTIONS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

type DayState = { on: boolean; start: string; end: string };

function hoursFromApi(days: BusinessHourDay[]): DayState[] {
  return DAY_KEYS.map((_, index) => {
    const row = days.find((d) => d.day === index);
    return row
      ? { on: row.on, start: row.start, end: row.end }
      : { on: false, start: "09:00", end: "17:00" };
  });
}

function hoursToApi(days: DayState[]): BusinessHourDay[] {
  return days.map((row, day) => ({
    day,
    on: row.on,
    start: row.start,
    end: row.end,
  }));
}

function SelectChevronWrap({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`${styles.selectWrap} ${className ?? ""}`}>
      {children}
      <span className={styles.selectChevron} aria-hidden>
        <ChevronDownIcon size={14} color="var(--text-tertiary)" />
      </span>
    </div>
  );
}

export default function GeneralSettingsPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [hours, setHours] = useState<DayState[]>(() => hoursFromApi(DEFAULT_BUSINESS_HOURS));
  const [timezone, setTimezone] = useState("Asia/Baghdad");
  const [saveError, setSaveError] = useState<string | null>(null);
  const { message: saveMessage, show: showSaveMessage, clear: clearSaveMessage } = useTransientMessage(4000);
  const {
    companyName,
    setCompanyName,
    setCompanyLogoFromFile,
    setCompanyLogoUrl,
    setWorkspaceTimezone,
  } = useCompanySettings();
  const displayBranding = useDisplayBranding();
  const { locale, setLocale, t } = useLanguage();
  const { data, isLoading } = useGeneralSettingsQuery();
  const updateMutation = useUpdateGeneralSettingsMutation();

  useEffect(() => {
    if (!data?.settings) return;

    setCompanyName(data.settings.companyName);
    if (data.settings.logoUrl) {
      setCompanyLogoUrl(data.settings.logoUrl);
    }
    setTimezone(data.settings.timezone);
    setWorkspaceTimezone(data.settings.timezone);
    setHours(hoursFromApi(data.settings.businessHours));
    if (data.settings.language === "en" || data.settings.language === "ar") {
      setLocale(data.settings.language as AppLocale);
    }
  }, [data, setCompanyLogoUrl, setCompanyName, setLocale, setWorkspaceTimezone]);

  const previewLetter = useMemo(
    () => firstGraphicLetter(displayBranding.companyName),
    [displayBranding.companyName],
  );
  const logoPreview = displayBranding.companyLogo;
  const hasLogoGraphic = logoPreview.trim() !== "";

  const setDay = (index: number, patch: Partial<DayState>) => {
    setHours((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  };

  const onLanguageChange = (value: string) => {
    setLocale(value as AppLocale);
  };

  const onSave = async () => {
    clearSaveMessage();
    setSaveError(null);
    try {
      await updateMutation.mutateAsync({
        companyName,
        logoUrl: logoPreview,
        timezone,
        language: locale,
        businessHours: hoursToApi(hours),
      });
      showSaveMessage(isMockDataEnabled() ? t("mock.demoModeBlocked") : t("general.saved"));
    } catch {
      setSaveError(t("general.saveError"));
    }
  };

  return (
    <div className={styles.page} id="general-settings-page">
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t("general.title")}</h1>
        <p className={styles.pageSubtitle}>{t("general.subtitle")}</p>
      </header>

      <div className={styles.stack}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t("general.companyInfo")}</h2>
            <p className={styles.cardDesc}>{t("general.companyInfoDesc")}</p>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="company-name">
              {t("general.companyName")}
            </label>
            <input
              id="company-name"
              type="text"
              className={styles.input}
              value={companyName}
              disabled={isLoading}
              onChange={(event) => setCompanyName(event.target.value)}
            />
          </div>

          <div className={styles.formGroup}>
            <span className={styles.label}>{t("general.companyLogo")}</span>
            <div className={styles.logoRow}>
              <div
                className={`${styles.logoMark} ${hasLogoGraphic ? styles.logoMarkImage : ""}`}
                aria-hidden
              >
                {hasLogoGraphic ? (
                  <div className={styles.logoPreviewFrame}>
                    <Image
                      src={logoPreview}
                      alt=""
                      fill
                      unoptimized
                      sizes="72px"
                      className={styles.logoPreviewImage}
                      priority={false}
                    />
                  </div>
                ) : (
                  previewLetter
                )}
              </div>
              <div className={styles.logoUploadWrap}>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className={styles.fileInput}
                  aria-label={t("general.logoUploadAria")}
                  onChange={(event) => setCompanyLogoFromFile(event.target.files?.[0] ?? null)}
                />
                <button type="button" className={styles.uploadBtn} onClick={() => fileRef.current?.click()}>
                  <UploadCloudIcon size={16} />
                  {t("general.uploadLogo")}
                </button>
              </div>
            </div>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="timezone">
                {t("general.timezone")}
              </label>
              <SelectChevronWrap>
                <select
                  id="timezone"
                  className={styles.select}
                  value={timezone}
                  disabled={isLoading}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {TIMEZONE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </SelectChevronWrap>
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="language">
                {t("general.language")}
              </label>
              <SelectChevronWrap>
                <select
                  id="language"
                  className={styles.select}
                  value={locale}
                  onChange={(e) => onLanguageChange(e.target.value)}
                >
                  <option value="en">{t("language.english")}</option>
                  <option value="ar">{t("language.arabic")}</option>
                </select>
              </SelectChevronWrap>
            </div>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t("general.businessHours")}</h2>
            <p className={styles.cardDesc}>{t("general.businessHoursDesc")}</p>
          </div>

          <ul className={styles.hoursList}>
            {DAY_KEYS.map((dayKey, index) => {
              const row = hours[index]!;
              return (
                <li key={dayKey} className={styles.hoursRow}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.on}
                    className={`${styles.pillToggle} ${row.on ? styles.pillToggleOn : ""}`}
                    onClick={() => setDay(index, { on: !row.on })}
                  >
                    <span className={styles.pillKnob} />
                  </button>
                  <span className={styles.dayName}>{t(dayKey)}</span>
                  <div className={styles.timeRow}>
                    {row.on ? (
                      <>
                        <SelectChevronWrap className={styles.timeSelectWrap}>
                          <select
                            className={styles.select}
                            value={row.start}
                            onChange={(e) => setDay(index, { start: e.target.value })}
                          >
                            {TIME_OPTIONS.map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </SelectChevronWrap>
                        <span className={styles.toLabel}>{t("general.to")}</span>
                        <SelectChevronWrap className={styles.timeSelectWrap}>
                          <select
                            className={styles.select}
                            value={row.end}
                            onChange={(e) => setDay(index, { end: e.target.value })}
                          >
                            {TIME_OPTIONS.map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </SelectChevronWrap>
                      </>
                    ) : (
                      <span className={styles.closedHint}>{t("general.closed")}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className={styles.footerActions}>
        <button
          type="button"
          className={styles.saveBtn}
          disabled={updateMutation.isPending || isLoading}
          onClick={() => void onSave()}
        >
          {updateMutation.isPending ? t("general.saving") : t("general.saveChanges")}
        </button>
      </div>

      {saveMessage ? (
        <PageToast
          message={saveMessage}
          variant="success"
          onDismiss={clearSaveMessage}
          autoHideMs={4000}
        />
      ) : null}
      {saveError ? (
        <PageToast
          message={saveError}
          variant="error"
          onDismiss={() => setSaveError(null)}
          autoHideMs={5000}
        />
      ) : null}
    </div>
  );
}
