"use client";

import React from "react";
import styles from "./page.module.css";
import { DownloadIcon, ReportsIcon, FilterIcon } from "../components/icons";

const reports = [
  {
    title: "Monthly Summary Report",
    desc: "Auto-compiled report — qualified, not qualified, accepted, response times",
    icon: "📊",
  },
  {
    title: "Loan Campaign KPIs",
    desc: "# qualified · # accepted · conversion rate · trend over time",
    icon: "🎯",
  },
  {
    title: "Channel Breakdown",
    desc: "Volume and qualification rate per channel",
    icon: "📡",
  },
  {
    title: "Agent Performance",
    desc: "Avg. response time · tickets resolved · escalation rate per agent",
    icon: "👤",
  },
  {
    title: "Conversation Volume",
    desc: "Daily / weekly / monthly line chart",
    icon: "📈",
  },
  {
    title: "Geographic Distribution",
    desc: "Qualified users by branch / region",
    icon: "🗺️",
  },
];

export default function ReportsPage() {
  return (
    <div className={styles.reports} id="reports-page">
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Reports & Analytics</h1>
          <p className={styles.pageSubtitle}>Generate reports and track KPIs</p>
        </div>
      </div>

      {/* Export Controls */}
      <section className={styles.exportControls} id="export-controls">
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel}>Date Range</label>
          <div className={styles.dateRange}>
            <input type="date" className={styles.dateInput} defaultValue="2026-03-01" />
            <span className={styles.dateSep}>to</span>
            <input type="date" className={styles.dateInput} defaultValue="2026-04-05" />
          </div>
        </div>
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel}>Channel</label>
          <select className={styles.selectInput}>
            <option>All Channels</option>
            <option>Facebook</option>
            <option>Instagram</option>
            <option>WhatsApp</option>
            <option>Website</option>
          </select>
        </div>
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel}>Role</label>
          <select className={styles.selectInput}>
            <option>All Roles</option>
            <option>Admin</option>
            <option>Loan Officer</option>
            <option>Customer Support</option>
          </select>
        </div>
        <div className={styles.exportBtns}>
          <button className={styles.exportBtn} id="export-pdf">
            <DownloadIcon size={16} /> Export PDF
          </button>
          <button className={styles.exportBtn} id="export-excel">
            <DownloadIcon size={16} /> Export Excel
          </button>
        </div>
      </section>

      {/* Report Widgets Grid */}
      <section className={styles.reportsGrid} id="reports-grid">
        {reports.map((report, i) => (
          <div key={i} className={styles.reportCard}>
            <div className={styles.reportIcon}>{report.icon}</div>
            <div className={styles.reportInfo}>
              <h3 className={styles.reportTitle}>{report.title}</h3>
              <p className={styles.reportDesc}>{report.desc}</p>
            </div>
            <div className={styles.reportPlaceholder}>
              <div className={styles.placeholderChart}>
                {/* Simple visual placeholder */}
                <div className={styles.miniBar} style={{ height: "60%" }} />
                <div className={styles.miniBar} style={{ height: "80%" }} />
                <div className={styles.miniBar} style={{ height: "45%" }} />
                <div className={styles.miniBar} style={{ height: "90%" }} />
                <div className={styles.miniBar} style={{ height: "70%" }} />
                <div className={styles.miniBar} style={{ height: "55%" }} />
              </div>
            </div>
            <button className={styles.viewReportBtn}>View Full Report</button>
          </div>
        ))}
      </section>
    </div>
  );
}
