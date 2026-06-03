"use client";

import React, { useCallback, useEffect, useState } from "react";
import styles from "./ReportsPage.module.css";
import { DownloadIcon } from "@/components/icons";
import {
  defaultReportFilters,
  reportTabForCardIndex,
  type ReportChannelFilter,
  type ReportFilters,
  type ReportTabId,
} from "@/features/reports/services/reportPanelData";
import { downloadVitasMonthlySummaryPdf } from "@/features/reports/services/vitasMonthlyReportPdf";
import { useReportsSnapshotQuery } from "@/features/reports/services/reportsApi";
import { ReportDetailPanel } from "@/features/reports/components/ReportDetailPanel";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { REPORT_CARD_KEYS } from "@/lib/i18n/translations";

const REPORT_ICONS = ["📊", "📡", "👤", "📈", "🗺️"];

const CHANNEL_OPTIONS: ReportChannelFilter[] = ["All", "WhatsApp", "Facebook", "Instagram", "Website", "App"];

export default function ReportsPage() {
  const { t, formatNumber, locale } = useLanguage();
  const [filters, setFilters] = useState<ReportFilters>(() => defaultReportFilters());
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<ReportTabId>("overview");

  const reportsQuery = useReportsSnapshotQuery(filters);
  const pageQuery = usePageQuery(reportsQuery, {
    isEmpty: () => false,
    errorFallback: t("queryBoundary.errorDefault"),
  });
  const reportSnapshot = reportsQuery.data?.report;
  const livePreview = reportSnapshot?.kpi ?? {
    totalConversations: 0,
    qualifiedLeads: 0,
    acceptedLoans: 0,
  };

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
    if (!reportSnapshot) return;
    downloadVitasMonthlySummaryPdf(reportSnapshot, locale);
  }, [reportSnapshot, locale]);

  const channelLabel = (ch: ReportChannelFilter) => {
    if (ch === "All") return t("reports.allChannels");
    if (ch === "WhatsApp") return t("channel.whatsapp");
    if (ch === "Facebook") return t("channel.facebook");
    if (ch === "Instagram") return t("channel.instagram");
    return ch;
  };

  return (
    <div className={styles.reports} id="reports-page">
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t("reports.title")}</h1>
          <p className={styles.pageSubtitle}>{t("reports.subtitle")}</p>
        </div>
      </div>

      <section className={styles.exportControls} id="export-controls">
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel} htmlFor="reports-start">
            {t("reports.dateRange")}
          </label>
          <div className={styles.dateRange}>
            <input
              id="reports-start"
              type="date"
              className={styles.dateInput}
              value={filters.startISO}
              onChange={(e) => setFilters((f) => ({ ...f, startISO: e.target.value }))}
            />
            <span className={styles.dateSep}>{t("reports.dateTo")}</span>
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
            {t("reports.channel")}
          </label>
          <select
            id="reports-channel"
            className={styles.selectInput}
            value={filters.channel}
            onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value as ReportChannelFilter }))}
          >
            {CHANNEL_OPTIONS.map((ch) => (
              <option key={ch} value={ch}>
                {channelLabel(ch)}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.controlGroup}>
          <label className={styles.controlLabel} htmlFor="reports-role">
            {t("reports.role")}
          </label>
          <select
            id="reports-role"
            className={styles.selectInput}
            value={filters.role}
            onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
          >
            <option value="All Roles">{t("reports.allRoles")}</option>
            <option value="Admin">{t("reports.role.admin")}</option>
            <option value="Loan Officer">{t("reports.role.loanOfficer")}</option>
            <option value="Customer Support">{t("reports.role.customerSupport")}</option>
          </select>
        </div>
        <div className={styles.exportBtns}>
          <button type="button" className={styles.exportBtn} id="export-pdf" onClick={handleExportPdf}>
            <DownloadIcon size={16} /> {t("reports.exportPdf")}
          </button>
        </div>
      </section>

      <QueryBoundary
        isLoading={pageQuery.isLoading}
        isError={pageQuery.isError}
        errorMessage={pageQuery.errorMessage}
        isEmpty={false}
        skeletonRows={6}
      >
      <p className={styles.liveStrip} aria-live="polite">
        {t("reports.liveStrip")}{" "}
        <strong>{t("reports.conversations", { count: formatNumber(livePreview.totalConversations) })}</strong>,{" "}
        <strong>{t("reports.qualified", { count: formatNumber(livePreview.qualifiedLeads) })}</strong>,{" "}
        <strong>{t("reports.acceptedLoans", { count: formatNumber(livePreview.acceptedLoans) })}</strong>
      </p>

      <section className={styles.reportsGrid} id="reports-grid">
        {REPORT_CARD_KEYS.map((report, i) => (
          <div key={report.title} className={styles.reportCard}>
            <div className={styles.reportIcon}>{REPORT_ICONS[i]}</div>
            <div className={styles.reportInfo}>
              <h3 className={styles.reportTitle}>{t(report.title)}</h3>
              <p className={styles.reportDesc}>{t(report.desc)}</p>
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
              {t("reports.viewFull")}
            </button>
          </div>
        ))}
      </section>
      </QueryBoundary>

      <ReportDetailPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        filters={filters}
        activeTab={panelTab}
        onTabChange={setPanelTab}
        report={reportSnapshot}
        isReportLoading={reportsQuery.isLoading}
        isReportError={reportsQuery.isError}
      />
    </div>
  );
}
