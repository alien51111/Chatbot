"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./ReportsPage.module.css";
import { DownloadIcon } from "@/components/icons";
import {
  defaultReportFilters,
  reportTabForCardIndex,
  type ReportChannelFilter,
  type ReportFilters,
  type ReportTabId,
} from "@/features/reports/services/reportPanelData";
import type { ReportsSnapshot } from "@/features/reports/services/reportsApi";
import { downloadVitasMonthlySummaryPdf } from "@/features/reports/services/vitasMonthlyReportPdf";
import { useReportsSnapshotQuery } from "@/features/reports/services/reportsApi";
import { ReportDetailPanel } from "@/features/reports/components/ReportDetailPanel";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { REPORT_CARD_KEYS } from "@/lib/i18n/translations";

const REPORT_ICONS = ["📊", "📡", "👤", "📈", "🗺️"];

const CHANNEL_OPTIONS: ReportChannelFilter[] = ["All", "WhatsApp", "Facebook", "Instagram"];

function normalizeSparkline(values: number[], slots = 6): number[] {
  const src = values.length >= slots ? values.slice(-slots) : values;
  if (src.length === 0) return Array.from({ length: slots }, () => 8);
  const max = Math.max(...src, 1);
  const heights = src.map((v) => Math.max(8, Math.round((v / max) * 90)));
  while (heights.length < slots) heights.unshift(8);
  return heights;
}

function sparklineForCard(index: number, report?: ReportsSnapshot | null): number[] {
  if (!report) return [30, 45, 60, 40, 55, 70];
  switch (index) {
    case 0:
      return normalizeSparkline(report.conversationBars.map((b) => b.qualified + b.notQualified));
    case 1:
      return normalizeSparkline(report.channelPerformance.map((c) => c.conversations));
    case 2:
      return normalizeSparkline(report.agentRows.map((a) => a.conversations));
    case 3:
      return normalizeSparkline(report.volumeSeries.map((p) => p.conversations));
    case 4:
      return normalizeSparkline(report.geographic.byBranch.map((b) => b.qualified));
    default:
      return [30, 45, 60, 40, 55, 70];
  }
}

export default function ReportsPage() {
  const { t, formatNumber, locale } = useLanguage();
  const [filters, setFilters] = useState<ReportFilters>(() => defaultReportFilters());
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<ReportTabId>("overview");

  const reportsQuery = useReportsSnapshotQuery(filters);
  const { refetch, isFetching, dataUpdatedAt } = reportsQuery;
  const pageQuery = usePageQuery(reportsQuery, {
    isEmpty: () => false,
    errorFallback: t("queryBoundary.errorDefault"),
  });
  const reportSnapshot = reportsQuery.data?.report;
  const livePreview = reportSnapshot?.kpi ?? {
    totalConversations: 0,
    qualifiedLeads: 0,
    conversionRatePct: 0,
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

  const updatedLabel = useMemo(() => {
    const iso = reportSnapshot?.generatedAt;
    const stamp = dataUpdatedAt ? new Date(dataUpdatedAt) : iso ? new Date(iso) : null;
    if (!stamp) return "—";
    return stamp.toLocaleString(locale === "ar" ? "ar-IQ" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [reportSnapshot?.generatedAt, dataUpdatedAt, locale]);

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
        <div className={styles.exportBtns}>
          <span className={styles.updatedStamp}>{t("reports.lastUpdated", { time: updatedLabel })}</span>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            {isFetching ? t("reports.refreshing") : t("reports.refresh")}
          </button>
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
        <strong>{t("reports.conversionRate", { pct: formatNumber(livePreview.conversionRatePct) })}</strong>
      </p>

      <section className={styles.reportsGrid} id="reports-grid">
        {REPORT_CARD_KEYS.map((report, i) => {
          const sparkline = sparklineForCard(i, reportSnapshot);
          return (
          <div key={report.title} className={styles.reportCard}>
            <div className={styles.reportIcon}>{REPORT_ICONS[i]}</div>
            <div className={styles.reportInfo}>
              <h3 className={styles.reportTitle}>{t(report.title)}</h3>
              <p className={styles.reportDesc}>{t(report.desc)}</p>
            </div>
            <div className={styles.reportPlaceholder}>
              <div className={styles.placeholderChart}>
                {sparkline.map((height, barIndex) => (
                  <div key={barIndex} className={styles.miniBar} style={{ height: `${height}%` }} />
                ))}
              </div>
            </div>
            <button type="button" className={styles.viewReportBtn} onClick={() => openReport(i)}>
              {t("reports.viewFull")}
            </button>
          </div>
        );
        })}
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
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
      />
    </div>
  );
}
