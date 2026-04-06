"use client";

import React from "react";
import styles from "./page.module.css";

export default function GeneralSettingsPage() {
  return (
    <div className={styles.settings} id="general-settings-page">
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>General Settings</h1>
        <p className={styles.pageSubtitle}>Platform configuration and preferences</p>
      </div>

      <div className={styles.settingsGrid}>
        {/* Platform Settings */}
        <section className={styles.settingsCard}>
          <h2 className={styles.cardTitle}>Platform</h2>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Chatbot Name</label>
            <input type="text" className={styles.formInput} defaultValue="Layla" />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Default Language</label>
            <select className={styles.formSelect}>
              <option>Arabic</option>
              <option>English</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>AI Engine</label>
            <input type="text" className={styles.formInput} defaultValue="Gemini" disabled />
          </div>
        </section>

        {/* Channel Configuration */}
        <section className={styles.settingsCard}>
          <h2 className={styles.cardTitle}>Connected Channels</h2>
          {[
            { name: "Facebook", connected: true, color: "var(--channel-facebook)" },
            { name: "Instagram", connected: true, color: "var(--channel-instagram)" },
            { name: "WhatsApp", connected: true, color: "var(--channel-whatsapp)" },
            { name: "Website Widget", connected: false, color: "var(--channel-website)" },
          ].map((ch) => (
            <div key={ch.name} className={styles.channelRow}>
              <span className={styles.channelDot} style={{ background: ch.color }} />
              <span className={styles.channelName}>{ch.name}</span>
              <span className={`${styles.channelStatus} ${ch.connected ? styles.connected : styles.disconnected}`}>
                {ch.connected ? "Connected" : "Not Connected"}
              </span>
              <button className={styles.configBtn}>{ch.connected ? "Configure" : "Connect"}</button>
            </div>
          ))}
        </section>

        {/* Notification Settings */}
        <section className={styles.settingsCard}>
          <h2 className={styles.cardTitle}>Notifications</h2>
          {[
            { name: "New conversation alerts", enabled: true },
            { name: "Qualification status changes", enabled: true },
            { name: "Escalation alerts", enabled: true },
            { name: "Daily summary email", enabled: false },
          ].map((notif) => (
            <div key={notif.name} className={styles.toggleRow}>
              <span className={styles.toggleLabel}>{notif.name}</span>
              <div className={`${styles.toggle} ${notif.enabled ? styles.toggleOn : ""}`}>
                <div className={styles.toggleKnob} />
              </div>
            </div>
          ))}
        </section>

        {/* AI Configuration */}
        <section className={styles.settingsCard}>
          <h2 className={styles.cardTitle}>AI Configuration</h2>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Response Temperature</label>
            <input type="range" className={styles.rangeInput} min="0" max="100" defaultValue="30" />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Auto-escalation Threshold</label>
            <select className={styles.formSelect}>
              <option>After 3 failed attempts</option>
              <option>After 5 failed attempts</option>
              <option>Never auto-escalate</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Knowledge Base Sources</label>
            <span className={styles.sourceCount}>4 active datasets</span>
          </div>
        </section>
      </div>

      <div className={styles.saveBar}>
        <button className={styles.saveBtn}>Save Settings</button>
        <button className={styles.cancelBtn}>Cancel</button>
      </div>
    </div>
  );
}
