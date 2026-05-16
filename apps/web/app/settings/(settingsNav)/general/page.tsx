"use client";

import React, { useMemo, useRef, useState } from "react";
import Image from "next/image";
import styles from "./page.module.css";
import { ChevronDownIcon, UploadCloudIcon } from "../../../components/icons";
import { firstGraphicLetter, useCompanySettings } from "../../../context/CompanySettingsContext";

const TIME_OPTIONS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

type DayState = { on: boolean; start: string; end: string };

const defaultHours: DayState[] = DAYS.map((_, i) =>
  i >= 1 && i <= 4 ? { on: true, start: "09:00", end: "17:00" } : { on: false, start: "09:00", end: "17:00" }
);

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
  const [hours, setHours] = useState<DayState[]>(defaultHours);
  const { companyName, companyLogo, setCompanyName, setCompanyLogoFromFile } = useCompanySettings();

  const previewLetter = useMemo(() => firstGraphicLetter(companyName), [companyName]);
  const hasLogoGraphic = companyLogo.trim() !== "";

  const setDay = (index: number, patch: Partial<DayState>) => {
    setHours((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  };

  return (
    <div className={styles.page} id="general-settings-page">
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>General Settings</h1>
        <p className={styles.pageSubtitle}>Manage your company information and preferences</p>
      </header>

      <div className={styles.stack}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Company Information</h2>
            <p className={styles.cardDesc}>Update your company details</p>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="company-name">
              Company Name
            </label>
            <input
              id="company-name"
              type="text"
              className={styles.input}
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
            />
          </div>

          <div className={styles.formGroup}>
            <span className={styles.label}>Company Logo</span>
            <div className={styles.logoRow}>
              <div
                className={`${styles.logoMark} ${hasLogoGraphic ? styles.logoMarkImage : ""}`}
                aria-hidden
              >
                {hasLogoGraphic ? (
                  <div className={styles.logoPreviewFrame}>
                    <Image
                      src={companyLogo}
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
                  aria-label="Company logo upload"
                  onChange={(event) => setCompanyLogoFromFile(event.target.files?.[0] ?? null)}
                />
                <button type="button" className={styles.uploadBtn} onClick={() => fileRef.current?.click()}>
                  <UploadCloudIcon size={16} />
                  Upload Logo
                </button>
              </div>
            </div>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="timezone">
                Timezone
              </label>
              <SelectChevronWrap>
                <select id="timezone" className={styles.select}>
                  <option>Asia/Baghdad (GMT+3)</option>
                  <option>Asia/Dubai (GMT+4)</option>
                  <option>UTC (GMT+0)</option>
                </select>
              </SelectChevronWrap>
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="language">
                Language
              </label>
              <SelectChevronWrap>
                <select id="language" className={styles.select}>
                  <option>English</option>
                  <option>Arabic</option>
                </select>
              </SelectChevronWrap>
            </div>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Business Hours</h2>
            <p className={styles.cardDesc}>Set your operating hours for each day</p>
          </div>

          <ul className={styles.hoursList}>
            {DAYS.map((day, index) => {
              const row = hours[index]!;
              return (
                <li key={day} className={styles.hoursRow}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.on}
                    className={`${styles.pillToggle} ${row.on ? styles.pillToggleOn : ""}`}
                    onClick={() => setDay(index, { on: !row.on })}
                  >
                    <span className={styles.pillKnob} />
                  </button>
                  <span className={styles.dayName}>{day}</span>
                  <div className={styles.timeRow}>
                    {row.on ? (
                      <>
                        <SelectChevronWrap className={styles.timeSelectWrap}>
                          <select
                            className={styles.select}
                            value={row.start}
                            onChange={(e) => setDay(index, { start: e.target.value })}
                          >
                            {TIME_OPTIONS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </SelectChevronWrap>
                        <span className={styles.toLabel}>to</span>
                        <SelectChevronWrap className={styles.timeSelectWrap}>
                          <select
                            className={styles.select}
                            value={row.end}
                            onChange={(e) => setDay(index, { end: e.target.value })}
                          >
                            {TIME_OPTIONS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </SelectChevronWrap>
                      </>
                    ) : (
                      <span className={styles.closedHint}>Closed</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className={styles.footerActions}>
        <button type="button" className={styles.saveBtn}>
          Save Changes
        </button>
      </div>
    </div>
  );
}
