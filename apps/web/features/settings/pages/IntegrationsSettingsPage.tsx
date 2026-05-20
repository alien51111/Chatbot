"use client";

import React from "react";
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

const CARDS: {
  id: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  connected: boolean;
  icon: typeof WhatsAppIcon;
  iconBg: string;
}[] = [
  {
    id: "wa",
    titleKey: "integrations.wa.title",
    descKey: "integrations.wa.desc",
    connected: true,
    icon: WhatsAppIcon,
    iconBg: "var(--channel-whatsapp)",
  },
  {
    id: "fb",
    titleKey: "integrations.fb.title",
    descKey: "integrations.fb.desc",
    connected: false,
    icon: FacebookIcon,
    iconBg: "var(--channel-facebook)",
  },
  {
    id: "ig",
    titleKey: "integrations.ig.title",
    descKey: "integrations.ig.desc",
    connected: true,
    icon: InstagramIcon,
    iconBg: "var(--channel-instagram)",
  },
  {
    id: "web",
    titleKey: "integrations.web.title",
    descKey: "integrations.web.desc",
    connected: false,
    icon: WebsiteIcon,
    iconBg: "var(--channel-website)",
  },
];

export default function IntegrationsSettingsPage() {
  const { t } = useLanguage();

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t("integrations.title")}</h1>
        <p className={styles.pageSubtitle}>{t("integrations.subtitle")}</p>
      </header>

      <div className={styles.grid}>
        {CARDS.map((card) => (
          <article key={card.id} className={styles.card}>
            <div className={styles.cardTop}>
              <div className={styles.iconBadge} style={{ background: card.iconBg }}>
                <card.icon size={22} color="#ffffff" />
              </div>
              {card.connected ? (
                <span className={styles.connectedPill}>{t("integrations.connected")}</span>
              ) : (
                <button type="button" className={styles.connectBtn}>
                  {t("integrations.connect")}
                </button>
              )}
            </div>
            <h2 className={styles.cardTitle}>{t(card.titleKey)}</h2>
            <p className={styles.cardDesc}>{t(card.descKey)}</p>
            <button type="button" className={styles.settingsLink}>
              <CogSmallIcon size={14} />
              {t("integrations.settings")}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
