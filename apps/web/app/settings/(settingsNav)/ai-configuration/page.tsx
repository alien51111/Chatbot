"use client";

import React, { useId, useState } from "react";
import styles from "./page.module.css";
import { ChevronDownIcon } from "../../../components/icons";

const BEHAVIOR_ROWS = [
  { key: "tone", label: "Match brand tone in replies", defaultOn: true },
  { key: "sources", label: "Prioritize approved knowledge sources", defaultOn: true },
  { key: "escalate", label: "Suggest escalation when confidence is low", defaultOn: true },
  { key: "history", label: "Use customer history for context", defaultOn: false },
] as const;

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

export default function AiConfigurationPage() {
  const tempId = useId();
  const [temp, setTemp] = useState(0.7);
  const [behavior, setBehavior] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(BEHAVIOR_ROWS.map((r) => [r.key, r.defaultOn]))
  );

  const toggleBehavior = (key: string) => {
    setBehavior((s) => ({ ...s, [key]: !s[key] }));
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>AI Configuration</h1>
        <p className={styles.pageSubtitle}>Configure your AI model settings</p>
      </header>

      <div className={styles.stack}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Gemini AI Settings</h2>
            <p className={styles.cardDesc}>Credentials and generation parameters for your workspace.</p>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="api-key">
              API Key
            </label>
            <input
              id="api-key"
              type="password"
              className={styles.input}
              defaultValue="••••••••••••"
              autoComplete="off"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="model">
              Model
            </label>
            <SelectChevronWrap>
              <select id="model" className={styles.select}>
                <option>Gemini Pro</option>
                <option>Gemini Flash</option>
              </select>
            </SelectChevronWrap>
          </div>

          <div className={styles.formGroup}>
            <div className={styles.sliderHead}>
              <label className={styles.label} htmlFor={tempId}>
                Temperature
              </label>
              <span className={styles.sliderValue}>{temp.toFixed(1)}</span>
            </div>
            <input
              id={tempId}
              type="range"
              className={styles.slider}
              min={0}
              max={1}
              step={0.1}
              value={temp}
              onChange={(e) => setTemp(Number(e.target.value))}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="max-tokens">
              Max Tokens
            </label>
            <input id="max-tokens" type="number" className={styles.input} defaultValue={1024} min={256} />
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Response Behavior</h2>
          <ul className={styles.toggleList}>
            {BEHAVIOR_ROWS.map((row) => {
              const on = behavior[row.key] ?? false;
              return (
                <li key={row.key} className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>{row.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    className={`${styles.pillToggle} ${on ? styles.pillToggleOn : ""}`}
                    onClick={() => toggleBehavior(row.key)}
                  >
                    <span className={styles.pillKnob} />
                  </button>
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
