"use client";

import React from "react";
import styles from "./page.module.css";
import {
  WhatsAppIcon,
  FacebookIcon,
  InstagramIcon,
  WebsiteIcon,
  CogSmallIcon,
} from "../../../components/icons";

const CARDS = [
  {
    id: "wa",
    title: "WhatsApp Business API",
    description: "Send and receive customer messages on WhatsApp.",
    connected: true,
    icon: WhatsAppIcon,
    iconBg: "var(--channel-whatsapp)",
  },
  {
    id: "fb",
    title: "Facebook Messenger",
    description: "Connect your Facebook Page for inbound chats.",
    connected: false,
    icon: FacebookIcon,
    iconBg: "var(--channel-facebook)",
  },
  {
    id: "ig",
    title: "Instagram",
    description: "Route Instagram DMs into the support inbox.",
    connected: true,
    icon: InstagramIcon,
    iconBg: "var(--channel-instagram)",
  },
  {
    id: "web",
    title: "Website Widget",
    description: "Embed the chat widget on your public website.",
    connected: false,
    icon: WebsiteIcon,
    iconBg: "var(--channel-website)",
  },
] as const;

export default function IntegrationsSettingsPage() {
  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Integrations</h1>
        <p className={styles.pageSubtitle}>Connect and manage your external services</p>
      </header>

      <div className={styles.grid}>
        {CARDS.map((card) => (
          <article key={card.id} className={styles.card}>
            <div className={styles.cardTop}>
              <div className={styles.iconBadge} style={{ background: card.iconBg }}>
                <card.icon size={22} color="#ffffff" />
              </div>
              {card.connected ? (
                <span className={styles.connectedPill}>✓ Connected</span>
              ) : (
                <button type="button" className={styles.connectBtn}>
                  Connect
                </button>
              )}
            </div>
            <h2 className={styles.cardTitle}>{card.title}</h2>
            <p className={styles.cardDesc}>{card.description}</p>
            <button type="button" className={styles.settingsLink}>
              <CogSmallIcon size={14} />
              Settings
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
