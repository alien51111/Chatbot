"use client";

import React, { useId, useState } from "react";
import styles from "./AiConfigurationSettingsPage.module.css";
import { ChevronDownIcon } from "@/components/icons";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";

const BEHAVIOR_ROWS: { key: string; labelKey: TranslationKey; defaultOn: boolean }[] = [
  { key: "tone", labelKey: "aiConfig.behavior.tone", defaultOn: true },
  { key: "sources", labelKey: "aiConfig.behavior.sources", defaultOn: true },
  { key: "escalate", labelKey: "aiConfig.behavior.escalate", defaultOn: true },
  { key: "history", labelKey: "aiConfig.behavior.history", defaultOn: false },
];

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
  const { t } = useLanguage();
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
        <h1 className={styles.pageTitle}>{t("aiConfig.title")}</h1>
        <p className={styles.pageSubtitle}>{t("aiConfig.subtitle")}</p>
      </header>

      <div className={styles.stack}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t("aiConfig.geminiTitle")}</h2>
            <p className={styles.cardDesc}>{t("aiConfig.geminiDesc")}</p>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="api-key">
              {t("aiConfig.apiKey")}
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
              {t("aiConfig.model")}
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
                {t("aiConfig.temperature")}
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
              {t("aiConfig.maxTokens")}
            </label>
            <input id="max-tokens" type="number" className={styles.input} defaultValue={1024} min={256} />
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{t("aiConfig.behaviorTitle")}</h2>
          <ul className={styles.toggleList}>
            {BEHAVIOR_ROWS.map((row) => {
              const on = behavior[row.key] ?? false;
              return (
                <li key={row.key} className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>{t(row.labelKey)}</span>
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
          {t("general.saveChanges")}
        </button>
      </div>
    </div>
  );
}
