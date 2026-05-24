"use client";

import React, { useEffect, useId, useState } from "react";
import styles from "./AiConfigurationSettingsPage.module.css";
import { ChevronDownIcon } from "@/components/icons";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  useAiSettingsQuery,
  useUpdateAiSettingsMutation,
} from "../hooks/useSettingsMutations";
import { AI_MODEL_OPTIONS, type AiBehaviorSettings } from "../types/settingsTypes";

const BEHAVIOR_ROWS: { key: string; labelKey: TranslationKey }[] = [
  { key: "tone", labelKey: "aiConfig.behavior.tone" },
  { key: "sources", labelKey: "aiConfig.behavior.sources" },
  { key: "escalate", labelKey: "aiConfig.behavior.escalate" },
  { key: "history", labelKey: "aiConfig.behavior.history" },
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
  const { data, isLoading } = useAiSettingsQuery();
  const updateMutation = useUpdateAiSettingsMutation();

  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState<string>(AI_MODEL_OPTIONS[0]);
  const [temp, setTemp] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1024);
  const [behavior, setBehavior] = useState<AiBehaviorSettings>({
    tone: true,
    sources: true,
    escalate: true,
    history: false,
  });
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!data?.settings) return;

    setApiKey(data.settings.apiKeyMasked);
    setModel(data.settings.model);
    setTemp(data.settings.temperature);
    setMaxTokens(data.settings.maxTokens);
    setBehavior(data.settings.behavior);
  }, [data]);

  const toggleBehavior = (key: keyof AiBehaviorSettings) => {
    setBehavior((s) => ({ ...s, [key]: !s[key] }));
  };

  const onSave = async () => {
    setSaveMessage(null);
    try {
      await updateMutation.mutateAsync({
        apiKey: apiKey.trim() ? apiKey : undefined,
        model,
        temperature: temp,
        maxTokens,
        enabled: true,
        behavior: {
          tone: behavior.tone,
          sources: behavior.sources,
          escalate: behavior.escalate,
          history: behavior.history,
        },
      });
      setSaveMessage(t("general.saved"));
    } catch {
      setSaveMessage(t("general.saveError"));
    }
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
              value={apiKey}
              disabled={isLoading}
              autoComplete="off"
              placeholder={data?.settings.hasApiKey ? "••••••••••••" : ""}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="model">
              {t("aiConfig.model")}
            </label>
            <SelectChevronWrap>
              <select
                id="model"
                className={styles.select}
                value={model}
                disabled={isLoading}
                onChange={(e) => setModel(e.target.value)}
              >
                {AI_MODEL_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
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
              disabled={isLoading}
              onChange={(e) => setTemp(Number(e.target.value))}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="max-tokens">
              {t("aiConfig.maxTokens")}
            </label>
            <input
              id="max-tokens"
              type="number"
              className={styles.input}
              value={maxTokens}
              min={256}
              disabled={isLoading}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
            />
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{t("aiConfig.behaviorTitle")}</h2>
          <ul className={styles.toggleList}>
            {BEHAVIOR_ROWS.map((row) => {
              const key = row.key as keyof AiBehaviorSettings;
              const on = behavior[key];
              return (
                <li key={row.key} className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>{t(row.labelKey)}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    disabled={isLoading}
                    className={`${styles.pillToggle} ${on ? styles.pillToggleOn : ""}`}
                    onClick={() => toggleBehavior(key)}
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
