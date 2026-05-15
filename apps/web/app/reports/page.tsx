"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";
import { DownloadIcon } from "../components/icons";
import {
  defaultReportFilters,
  reportTabForCardIndex,
  type ReportChannelFilter,
  type ReportFilters,
  type ReportTabId,
  getMonthlyReportSnapshot,
} from "../../lib/reportPanelData";
import { downloadVitasMonthlySummaryPdf } from "../../lib/vitasMonthlyReportPdf";
import { ReportDetailPanel } from "./ReportDetailPanel";

const reports = [
  {
    title: "Monthly Summary Report",
    desc: "Auto-compiled report — qualified, not qualified, accepted, response times",
    icon: "📊",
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

const CHANNEL_OPTIONS: ReportChannelFilter[] = ["All", "WhatsApp", "Facebook", "Instagram", "Website", "App"];

export default function ReportsPage() {
  const [filters, setFilters] = useState<ReportFilters>(() => defaultReportFilters());
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<ReportTabId>("overview");

  const livePreview = useMemo(() => getMonthlyReportSnapshot(filters), [filters]);

  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanelOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen]);

  const openReport = useCallback((cardIndex: number) => {
    setPanelTab(reportTabForCardIndex(cardIndex));
    setPanelOpen(true);
  }, []);

  const handleExportPdf = useCallback(() => {
    downloadVitasMonthlySummaryPdf(filters);
  }, [filters]);

  return (
    <div className={styles.reports} id="reports-page">
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Reports & Analytics</h1>
          <p className={styles.pageSubtitle}>Generate reports and track KPIs — figures sync with Vitas inbox & qualifications</p>
        </div>
      </div>

      {/* Export Controls */}
      <section className={styles.exportControls} id="export-controls">
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel} htmlFor="reports-start">
            Date Range
          </label>
          <div className={styles.dateRange}>
            <input
              id="reports-start"
              type="date"
              className={styles.dateInput}
              value={filters.startISO}
              onChange={(e) => setFilters((f) => ({ ...f, startISO: e.target.value }))}
            />
            <span className={styles.dateSep}>to</span>
            <input
              id="reports-end"
              type="date"
              className={styles.dateInput}
              value={filters.endISO}
              onChange={(e) => setFilters((f) => ({ ...f, endISO: e.target.value }))}
            />
          </div>
        </div>
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel} htmlFor="reports-channel">
            Channel
          </label>
          <select
            id="reports-channel"
            className={styles.selectInput}
            value={filters.channel}
            onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value as ReportChannelFilter }))}
          >
            {CHANNEL_OPTIONS.map((ch) => (
              <option key={ch} value={ch}>
                {ch === "All" ? "All Channels" : ch}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel} htmlFor="reports-role">
            Role
          </label>
          <select
            id="reports-role"
            className={styles.selectInput}
            value={filters.role}
            onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
          >
            <option>All Roles</option>
            <option>Admin</option>
            <option>Loan Officer</option>
            <option>Customer Support</option>
          </select>
        </div>
        <div className={styles.exportBtns}>
          <button type="button" className={styles.exportBtn} id="export-pdf" onClick={handleExportPdf}>
            <DownloadIcon size={16} /> Export PDF
          </button>
        </div>
      </section>

      <p className={styles.liveStrip} aria-live="polite">
        Current selection:{" "}
        <strong>
          {livePreview.kpi.totalConversations.toLocaleString("en-US")} conversations
        </strong>
        ,{" "}
        <strong>{livePreview.kpi.qualifiedLeads.toLocaleString("en-US")} qualified</strong>,{" "}
        <strong>{livePreview.kpi.acceptedLoans.toLocaleString("en-US")} accepted loans</strong>
      </p>

      {/* Report Widgets Grid */}
      <section className={styles.reportsGrid} id="reports-grid">
        {reports.map((report, i) => (
          <div key={report.title} className={styles.reportCard}>
            <div className={styles.reportIcon}>{report.icon}</div>
            <div className={styles.reportInfo}>
              <h3 className={styles.reportTitle}>{report.title}</h3>
              <p className={styles.reportDesc}>{report.desc}</p>
            </div>
            <div className={styles.reportPlaceholder}>
              <div className={styles.placeholderChart}>
                <div className={styles.miniBar} style={{ height: "60%" }} />
                <div className={styles.miniBar} style={{ height: "80%" }} />
                <div className={styles.miniBar} style={{ height: "45%" }} />
                <div className={styles.miniBar} style={{ height: "90%" }} />
                <div className={styles.miniBar} style={{ height: "70%" }} />
                <div className={styles.miniBar} style={{ height: "55%" }} />
              </div>
            </div>
            <button type="button" className={styles.viewReportBtn} onClick={() => openReport(i)}>
              View Full Report
            </button>
          </div>
        ))}
      </section>

      <ReportDetailPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        filters={filters}
        activeTab={panelTab}
        onTabChange={setPanelTab}
      />
    </div>
  );
}
