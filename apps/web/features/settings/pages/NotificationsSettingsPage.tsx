"use client";

import React, { useEffect, useState } from "react";
import styles from "./NotificationsSettingsPage.module.css";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  useNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
} from "../hooks/useSettingsMutations";

const ROWS: { key: "leads" | "escalation" | "daily" | "weekly"; labelKey: TranslationKey }[] = [
  { key: "leads", labelKey: "notifications.leads" },
  { key: "escalation", labelKey: "notifications.escalation" },
  { key: "daily", labelKey: "notifications.daily" },
  { key: "weekly", labelKey: "notifications.weekly" },
];

export default function NotificationSettingsPage() {
  const { t } = useLanguage();
  const { data, isLoading } = useNotificationPreferencesQuery();
  const updateMutation = useUpdateNotificationPreferencesMutation();
  const [state, setState] = useState<Record<string, boolean>>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!data?.preferences) return;
    setState({
      leads: data.preferences.emailLeads,
      escalation: data.preferences.emailEscalation,
      daily: data.preferences.emailDailySummary,
      weekly: data.preferences.emailWeeklyDigest,
    });
  }, [data]);

  const toggle = (key: string) => {
    setState((s) => ({ ...s, [key]: !s[key] }));
  };

  const onSave = async () => {
    setSaveMessage(null);
    try {
      await updateMutation.mutateAsync({
        emailLeads: state.leads,
        emailEscalation: state.escalation,
        emailDailySummary: state.daily,
        emailWeeklyDigest: state.weekly,
      });
      setSaveMessage(t("general.saved"));
    } catch {
      setSaveMessage(t("general.saveError"));
    }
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
                  disabled={isLoading}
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
        {saveMessage ? <p className={styles.saveMessage}>{saveMessage}</p> : null}
        <button
          type="button"
          className={styles.saveBtn}
          disabled={updateMutation.isPending || isLoading}
          onClick={() => void onSave()}
        >
          {updateMutation.isPending ? t("general.saving") : t("general.saveChanges")}
        </button>
      </div>
    </div>
  );
}
