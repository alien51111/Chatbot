"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./IntegrationsSettingsPage.module.css";
import {
  WhatsAppIcon,
  FacebookIcon,
  InstagramIcon,
  WebsiteIcon,
  CogSmallIcon,
} from "@/components/icons";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { getApiErrorMessage } from "@/services/api/client";
import {
  findIntegration,
  generateVerifyToken,
  getWebhookUrl,
  type IntegrationChannel,
  useDisconnectIntegrationMutation,
  useIntegrationsQuery,
  useSaveIntegrationMutation,
  useTestIntegrationMutation,
} from "@/features/settings/services/integrationsApi";

const CARD_CHANNEL_TYPES: Record<string, IntegrationChannel> = {
  wa: "whatsapp",
  fb: "facebook",
  ig: "instagram",
  web: "website",
};

type FieldDef = {
  key: string;
  labelKey: TranslationKey;
  type?: "text" | "password";
  autoGenerate?: boolean;
};

const CHANNEL_FIELDS: Record<IntegrationChannel, FieldDef[]> = {
  whatsapp: [
    { key: "phoneNumberId", labelKey: "integrations.fields.phoneNumberId" },
    { key: "accessToken", labelKey: "integrations.fields.accessToken", type: "password" },
    { key: "appSecret", labelKey: "integrations.fields.appSecret", type: "password" },
    { key: "webhookVerifyToken", labelKey: "integrations.fields.webhookVerifyToken", autoGenerate: true },
    { key: "businessAccountId", labelKey: "integrations.fields.businessAccountId" },
  ],
  facebook: [
    { key: "pageId", labelKey: "integrations.fields.pageId" },
    { key: "pageAccessToken", labelKey: "integrations.fields.pageAccessToken", type: "password" },
    { key: "appSecret", labelKey: "integrations.fields.appSecret", type: "password" },
    { key: "webhookVerifyToken", labelKey: "integrations.fields.webhookVerifyToken", autoGenerate: true },
  ],
  instagram: [
    { key: "igAccountId", labelKey: "integrations.fields.igAccountId" },
    { key: "pageAccessToken", labelKey: "integrations.fields.pageAccessToken", type: "password" },
    { key: "appSecret", labelKey: "integrations.fields.appSecret", type: "password" },
    { key: "webhookVerifyToken", labelKey: "integrations.fields.webhookVerifyToken", autoGenerate: true },
  ],
  website: [],
};

const CARDS: {
  id: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  icon: typeof WhatsAppIcon;
  iconBg: string;
}[] = [
  {
    id: "wa",
    titleKey: "integrations.wa.title",
    descKey: "integrations.wa.desc",
    icon: WhatsAppIcon,
    iconBg: "var(--channel-whatsapp)",
  },
  {
    id: "fb",
    titleKey: "integrations.fb.title",
    descKey: "integrations.fb.desc",
    icon: FacebookIcon,
    iconBg: "var(--channel-facebook)",
  },
  {
    id: "ig",
    titleKey: "integrations.ig.title",
    descKey: "integrations.ig.desc",
    icon: InstagramIcon,
    iconBg: "var(--channel-instagram)",
  },
  {
    id: "web",
    titleKey: "integrations.web.title",
    descKey: "integrations.web.desc",
    icon: WebsiteIcon,
    iconBg: "var(--channel-website)",
  },
];

const SECRET_FIELD_KEYS = new Set([
  "accessToken",
  "pageAccessToken",
  "appSecret",
  "webhookVerifyToken",
]);

function isSecretField(key: string): boolean {
  return SECRET_FIELD_KEYS.has(key);
}

function emptyForm(channel: IntegrationChannel): Record<string, string> {
  const fields = CHANNEL_FIELDS[channel];
  return Object.fromEntries(fields.map((f) => [f.key, ""]));
}

function looksLikeMaskedSecret(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return trimmed.includes("•") || trimmed.includes("●") || /^\*+$/.test(trimmed);
}

function buildFormValues(
  channel: IntegrationChannel,
  creds: Record<string, string>,
  isConnected: boolean,
): Record<string, string> {
  const form = emptyForm(channel);

  if (!isConnected) {
    if (CHANNEL_FIELDS[channel].some((field) => field.key === "webhookVerifyToken")) {
      form.webhookVerifyToken = generateVerifyToken();
    }
    return form;
  }

  for (const field of CHANNEL_FIELDS[channel]) {
    if (isSecretField(field.key)) {
      form[field.key] = "";
      continue;
    }
    const raw = String(creds[field.key] ?? "");
    form[field.key] = looksLikeMaskedSecret(raw) ? "" : raw;
  }

  return form;
}

function buildStoredSecretFlags(
  channel: IntegrationChannel,
  creds: Record<string, string>,
  isConnected: boolean,
): Record<string, boolean> {
  if (!isConnected) {
    return Object.fromEntries(
      CHANNEL_FIELDS[channel]
        .filter((field) => isSecretField(field.key))
        .map((field) => [field.key, false]),
    );
  }

  return Object.fromEntries(
    CHANNEL_FIELDS[channel]
      .filter((field) => isSecretField(field.key))
      .map((field) => [field.key, Boolean(String(creds[field.key] ?? "").trim())]),
  );
}

function buildCredentialsPayload(
  channel: IntegrationChannel,
  values: Record<string, string>,
): Record<string, string> {
  const payload: Record<string, string> = {};

  for (const field of CHANNEL_FIELDS[channel]) {
    const value = values[field.key]?.trim() ?? "";
    if (!value || looksLikeMaskedSecret(value)) continue;
    payload[field.key] = value;
  }

  return payload;
}

function formatTestDetails(
  channel: IntegrationChannel,
  details?: Record<string, unknown>,
): string | null {
  if (!details) return null;

  if (channel === "whatsapp") {
    const parts = [details.verified_name, details.display_phone_number]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0);
    return parts.length > 0 ? parts.join(" · ") : null;
  }

  if (channel === "facebook") {
    return typeof details.name === "string" ? details.name : null;
  }

  if (channel === "instagram") {
    if (typeof details.username === "string") return `@${details.username.replace(/^@/, "")}`;
    return typeof details.name === "string" ? details.name : null;
  }

  return null;
}

export default function IntegrationsSettingsPage() {
  const { t } = useLanguage();
  const integrationsQuery = useIntegrationsQuery();
  const pageQuery = usePageQuery(integrationsQuery, {
    isEmpty: () => false,
    errorFallback: "Failed to load integrations.",
  });
  const saveMutation = useSaveIntegrationMutation();
  const testMutation = useTestIntegrationMutation();
  const disconnectMutation = useDisconnectIntegrationMutation();

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [settingsCardId, setSettingsCardId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [testStatus, setTestStatus] = useState<"idle" | "success" | "error">("idle");
  const [testDetails, setTestDetails] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [hasStoredSecrets, setHasStoredSecrets] = useState<Record<string, boolean>>({});

  const integrations = integrationsQuery.data?.integrations;
  const activeChannel = settingsCardId ? CARD_CHANNEL_TYPES[settingsCardId] : null;

  const activeIntegration = useMemo(
    () => (activeChannel ? findIntegration(integrations, activeChannel) : undefined),
    [integrations, activeChannel],
  );

  useEffect(() => {
    if (!activeChannel) return;
    const creds = activeIntegration?.credentials ?? {};
    const isConnected = activeIntegration?.isConnected ?? false;
    setFormValues(buildFormValues(activeChannel, creds, isConnected));
    setHasStoredSecrets(buildStoredSecretFlags(activeChannel, creds, isConnected));
    setTestStatus(isConnected ? "success" : "idle");
    setTestDetails(null);
    setActionError(null);
    setActionSuccess(null);
  }, [activeChannel, activeIntegration, settingsCardId]);

  const openSettings = useCallback((cardId: string) => {
    setSettingsCardId(cardId);
    setCopied(false);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsCardId(null);
    setTestStatus("idle");
    setActionError(null);
    setActionSuccess(null);
  }, []);

  const handleFieldChange = useCallback((key: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
    setTestStatus("idle");
  }, []);

  const handleGenerateToken = useCallback(() => {
    setFormValues((prev) => ({ ...prev, webhookVerifyToken: generateVerifyToken() }));
    setTestStatus("idle");
  }, []);

  const handleCopyWebhook = useCallback(async (channel: IntegrationChannel) => {
    const url = getWebhookUrl(channel);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError("Failed to copy webhook URL.");
    }
  }, []);

  const handleSaveAndTest = useCallback(async () => {
    if (!activeChannel) return;

    setActionError(null);
    setActionSuccess(null);
    setTestDetails(null);
    setPendingCardId(settingsCardId);
    setTestStatus("idle");

    const payload = buildCredentialsPayload(activeChannel, formValues);

    try {
      await saveMutation.mutateAsync({ channel: activeChannel, credentials: payload });
      const testResult = await testMutation.mutateAsync(activeChannel);
      const detailLine = formatTestDetails(activeChannel, testResult.details);
      setTestStatus("success");
      setTestDetails(detailLine);
      setActionSuccess(
        detailLine
          ? `${t("integrations.testSuccess")} ${detailLine}`
          : t("integrations.testSuccess"),
      );
    } catch (error) {
      setTestStatus("error");
      setActionError(getApiErrorMessage(error, t("integrations.testFailed")));
    } finally {
      setPendingCardId(null);
    }
  }, [activeChannel, formValues, saveMutation, settingsCardId, t, testMutation]);

  const handleDisconnect = useCallback(async () => {
    if (!activeChannel) return;

    setActionError(null);
    setActionSuccess(null);
    setPendingCardId(settingsCardId);

    try {
      await disconnectMutation.mutateAsync(activeChannel);
      setFormValues(emptyForm(activeChannel));
      setTestStatus("idle");
      closeSettings();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Failed to disconnect."));
    } finally {
      setPendingCardId(null);
    }
  }, [activeChannel, closeSettings, disconnectMutation, settingsCardId]);

  const isSaving = saveMutation.isPending || testMutation.isPending;

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t("integrations.title")}</h1>
        <p className={styles.pageSubtitle}>{t("integrations.subtitle")}</p>
      </header>

      <QueryBoundary
        isLoading={pageQuery.isLoading}
        isError={pageQuery.isError}
        isEmpty={pageQuery.isEmpty}
        errorMessage={pageQuery.errorMessage}
      >
        <div className={styles.grid}>
          {CARDS.map((card) => {
            const channelType = CARD_CHANNEL_TYPES[card.id]!;
            const integration = findIntegration(integrations, channelType);
            const connected = integration?.isConnected ?? false;
            const isPending = pendingCardId === card.id;

            return (
              <article key={card.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.iconBadge} style={{ background: card.iconBg }}>
                    <card.icon size={22} color="#ffffff" />
                  </div>
                  {connected ? (
                    <span className={styles.connectedPill}>{t("integrations.connected")}</span>
                  ) : (
                    <button
                      type="button"
                      className={styles.connectBtn}
                      disabled={isPending}
                      onClick={() => openSettings(card.id)}
                    >
                      {t("integrations.connect")}
                    </button>
                  )}
                </div>
                <h2 className={styles.cardTitle}>{t(card.titleKey)}</h2>
                <p className={styles.cardDesc}>{t(card.descKey)}</p>
                <button
                  type="button"
                  className={styles.settingsLink}
                  disabled={isPending}
                  onClick={() => openSettings(card.id)}
                >
                  <CogSmallIcon size={14} />
                  {t("integrations.settings")}
                </button>
              </article>
            );
          })}
        </div>
      </QueryBoundary>

      {actionError && !settingsCardId ? (
        <p className={styles.feedbackError}>{actionError}</p>
      ) : null}

      {settingsCardId && activeChannel ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeSettings();
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="integration-settings-title">
            <h2 id="integration-settings-title" className={styles.modalTitle}>
              {t("integrations.modalTitle")}
            </h2>
            <p className={styles.modalHint}>{t("integrations.modalHint")}</p>

            <div className={styles.webhookBox}>
              <span className={styles.label}>{t("integrations.webhookUrl")}</span>
              <div className={styles.webhookRow}>
                <code className={styles.webhookCode}>{getWebhookUrl(activeChannel)}</code>
                <button
                  type="button"
                  className={styles.copyBtn}
                  onClick={() => void handleCopyWebhook(activeChannel)}
                >
                  {copied ? t("integrations.copied") : t("integrations.copy")}
                </button>
              </div>
            </div>

            {CHANNEL_FIELDS[activeChannel].map((field) => {
              const isSecret = isSecretField(field.key);
              const isConfigured = isSecret && hasStoredSecrets[field.key];
              const inputType =
                field.key === "webhookVerifyToken" && !isConfigured ? "text" : field.type ?? "text";

              return (
              <div key={field.key} className={styles.formGroup}>
                <label className={styles.label} htmlFor={`field-${field.key}`}>
                  {t(field.labelKey)}
                  {isConfigured ? (
                    <span className={styles.fieldSavedHint}>Configured</span>
                  ) : null}
                </label>
                <div className={field.autoGenerate ? styles.inputRow : undefined}>
                  <input
                    id={`field-${field.key}`}
                    className={styles.input}
                    type={inputType}
                    value={formValues[field.key] ?? ""}
                    placeholder={
                      isConfigured
                        ? "Leave blank to keep the saved value"
                        : field.key === "webhookVerifyToken"
                          ? "Auto-generated — copy this into Meta before saving"
                          : undefined
                    }
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    autoComplete={isSecret ? "new-password" : "off"}
                    data-1p-ignore={isSecret ? "true" : undefined}
                    data-lpignore={isSecret ? "true" : undefined}
                  />
                  {field.autoGenerate ? (
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={handleGenerateToken}
                    >
                      {t("integrations.generate")}
                    </button>
                  ) : null}
                </div>
              </div>
              );
            })}

            {testStatus === "success" ? (
              <p className={styles.feedbackSuccess}>
                {actionSuccess ?? t("integrations.testSuccess")}
                {testDetails ? <span className={styles.feedbackDetail}> {testDetails}</span> : null}
              </p>
            ) : null}
            {testStatus === "error" || actionError ? (
              <p className={styles.feedbackError}>{actionError ?? t("integrations.testFailed")}</p>
            ) : null}

            <div className={styles.modalActions}>
              {activeIntegration?.isConnected ? (
                <button
                  type="button"
                  className={styles.dangerBtn}
                  disabled={isSaving || disconnectMutation.isPending}
                  onClick={() => void handleDisconnect()}
                >
                  {t("integrations.disconnect")}
                </button>
              ) : (
                <span />
              )}
              <div className={styles.modalActionsRight}>
                <button type="button" className={styles.secondaryBtn} onClick={closeSettings}>
                  {t("integrations.cancel")}
                </button>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={isSaving || activeChannel === "website"}
                  onClick={() => void handleSaveAndTest()}
                >
                  {isSaving ? t("integrations.saving") : t("integrations.saveAndTest")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
