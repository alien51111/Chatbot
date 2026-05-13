"use client";

import React, { useState } from "react";
import styles from "./page.module.css";

const ROWS = [
  { key: "leads", label: "New lead notifications", defaultOn: true },
  { key: "escalation", label: "Escalation alerts", defaultOn: true },
  { key: "daily", label: "Daily summary reports", defaultOn: true },
  { key: "weekly", label: "Weekly analytics digest", defaultOn: false },
] as const;

export default function NotificationSettingsPage() {
  const [state, setState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ROWS.map((r) => [r.key, r.defaultOn]))
  );

  const toggle = (key: string) => {
    setState((s) => ({ ...s, [key]: !s[key] }));
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Notifications</h1>
        <p className={styles.pageSubtitle}>Manage your notification preferences</p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.cardSectionTitle}>Email Notifications</h2>
        <ul className={styles.list}>
          {ROWS.map((row) => {
            const on = state[row.key] ?? false;
            return (
              <li key={row.key} className={styles.row}>
                <span className={styles.rowLabel}>{row.label}</span>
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
          Save Changes
        </button>
      </div>
    </div>
  );
}
