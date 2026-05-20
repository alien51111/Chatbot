"use client";

import React, { useState } from "react";
import styles from "./NotificationsSettingsPage.module.css";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";

const ROWS: { key: string; labelKey: TranslationKey; defaultOn: boolean }[] = [
  { key: "leads", labelKey: "notifications.leads", defaultOn: true },
  { key: "escalation", labelKey: "notifications.escalation", defaultOn: true },
  { key: "daily", labelKey: "notifications.daily", defaultOn: true },
  { key: "weekly", labelKey: "notifications.weekly", defaultOn: false },
];

export default function NotificationSettingsPage() {
  const { t } = useLanguage();
  const [state, setState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ROWS.map((r) => [r.key, r.defaultOn]))
  );

  const toggle = (key: string) => {
    setState((s) => ({ ...s, [key]: !s[key] }));
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t("notifications.title")}</h1>
        <p className={styles.pageSubtitle}>{t("notifications.subtitle")}</p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.cardSectionTitle}>{t("notifications.emailSection")}</h2>
        <ul className={styles.list}>
          {ROWS.map((row) => {
            const on = state[row.key] ?? false;
            return (
              <li key={row.key} className={styles.row}>
                <span className={styles.rowLabel}>{t(row.labelKey)}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  className={`${styles.pillToggle} ${on ? styles.pillToggleOn : ""}`}
                  onClick={() => toggle(row.key)}
                >
                  <span className={styles.pillKnob} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={styles.footerActions}>
        <button type="button" className={styles.saveBtn}>
          {t("general.saveChanges")}
        </button>
      </div>
    </div>
  );
}
