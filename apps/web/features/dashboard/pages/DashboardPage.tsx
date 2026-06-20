"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import styles from "./DashboardPage.module.css";
import StatusPill from "@/features/dashboard/components/StatusPill";
import {
  emptyDashboardMetrics,
  PERIOD_ORDER,
  useDashboardMetricsQuery,
  type DashboardPeriod,
} from "@/features/dashboard/services/dashboardApi";
import { fetchReportsSnapshot } from "@/features/reports/services/reportsApi";
import type { ReportFilters } from "@/features/reports/services/reportPanelData";
import { downloadVitasMonthlySummaryPdf } from "@/features/reports/services/vitasMonthlyReportPdf";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { PERIOD_KEYS, type TranslationKey } from "@/lib/i18n/translations";

/* Arrow link icon used in card corners */
function ArrowUpRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}

function FilterChevron({ open }: { open: boolean }) {
  return (
    <span className={styles.filterChevron} aria-hidden>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 0.15s ease" }}>
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}

const DONUT_R = 48;
const DONUT_C = 2 * Math.PI * DONUT_R;

function dashboardPeriodToReportFilters(period: DashboardPeriod): ReportFilters {
  const end = new Date();
  const start = new Date(end);
  switch (period) {
    case "today":
      break;
    case "lastWeek":
      start.setUTCDate(start.getUTCDate() - 6);
      break;
    case "lastMonth":
      start.setUTCDate(start.getUTCDate() - 29);
      break;
    case "lastThreeMonths":
      start.setUTCDate(start.getUTCDate() - 89);
      break;
  }
  return {
    startISO: start.toISOString().slice(0, 10),
    endISO: end.toISOString().slice(0, 10),
    channel: "All",
  };
}

export default function DashboardPage() {
  const { t, formatNumber, locale } = useLanguage();
  const [tooltip, setTooltip] = useState<{ x: number; y: number; content: React.ReactNode } | null>(null);
  const [period, setPeriod] = useState<DashboardPeriod>("lastMonth");
  const [filterOpen, setFilterOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  const metricsQuery = useDashboardMetricsQuery(period);
  const pageQuery = usePageQuery(metricsQuery, {
    isEmpty: () => false,
    errorFallback: t("queryBoundary.errorDefault"),
  });
  const m = metricsQuery.data?.metrics ?? emptyDashboardMetrics(period);
  const periodPhrase = t(PERIOD_KEYS[period]);
  const lastWeekPhrase = t(PERIOD_KEYS.lastWeek);
  const formatInt = formatNumber;
  const channelLabel = (key: string): string => {
    const map: Record<string, TranslationKey> = {
      Instagram: "channel.instagram",
      Facebook: "channel.facebook",
      Whatsapp: "channel.whatsapp",
      WhatsApp: "channel.whatsapp",
    };
    return map[key] ? t(map[key]!) : key;
  };

  const handleExportReport = useCallback(async () => {
    setExporting(true);
    try {
      const filters = dashboardPeriodToReportFilters(period);
      const { report } = await fetchReportsSnapshot(filters);
      downloadVitasMonthlySummaryPdf(report, locale);
    } finally {
      setExporting(false);
    }
  }, [period, locale]);

  const { channelBars, barYTicks } = useMemo(() => {
    const maxVal = Math.max(...m.channels.map((c) => c.val), 1);
    const step = Math.max(1, Math.ceil(maxVal / 4));
    const top = step * 4;
    const ticks = [top, Math.round((top * 3) / 4), Math.round(top / 2), Math.round(top / 4), 0];
    const bars = m.channels.map((c) => ({
      ...c,
      h: Math.round((c.val / top) * 100),
    }));
    return { channelBars: bars, barYTicks: ticks };
  }, [m.channels]);

  const donutSegments = useMemo(() => {
    const { qualified, notQualified, pending } = m;
    const total = qualified + notQualified + pending;
    if (total <= 0) {
      return { qLen: 0, nqLen: 0, pLen: 0, pct: 0 };
    }
    const qLen = (qualified / total) * DONUT_C;
    const nqLen = (notQualified / total) * DONUT_C;
    const pLen = (pending / total) * DONUT_C;
    const pct = Math.round((qualified / total) * 100);
    return { qLen, nqLen, pLen, pct };
  }, [m.qualified, m.notQualified, m.pending]);

  const volumeChart = useMemo(() => {
    const samples = m.areaDaySamples;
    const n = samples.length;
    if (n === 0) {
      return {
        yTicks: [4, 3, 2, 1, 0],
        paths: { wa: "", fb: "", insta: "" },
        lines: { wa: "", fb: "", insta: "" },
      };
    }
    const totals = samples.map((s) => s.wa + s.fb + s.insta);
    const maxTotal = Math.max(...totals, 1);
    const topY = Math.max(4, Math.ceil(maxTotal / 4) * 4);
    const yTicks = [topY, Math.round((topY * 3) / 4), Math.round(topY / 2), Math.round(topY / 4), 0];
    const W = 500;
    const H = 180;
    const baseY = H - 4;
    const chartTop = 10;
    const chartH = baseY - chartTop;
    const xAt = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
    const yAt = (v: number) => baseY - (v / topY) * chartH;
    const yWa = samples.map((s) => yAt(s.wa));
    const yFb = samples.map((s) => yAt(s.wa + s.fb));
    const yIn = samples.map((s) => yAt(s.wa + s.fb + s.insta));
    const lineD = (ys: number[]) => ys.map((y, i) => `${i === 0 ? "M" : "L"} ${xAt(i)},${y}`).join(" ");
    const areaD = (yTop: number[], yBottom: number[]) => {
      let d = `M ${xAt(0)},${yBottom[0]}`;
      for (let i = 1; i < n; i += 1) d += ` L ${xAt(i)},${yBottom[i]}`;
      for (let i = n - 1; i >= 0; i -= 1) d += ` L ${xAt(i)},${yTop[i]}`;
      return `${d} Z`;
    };
    const yBase = samples.map(() => baseY);
    return {
      yTicks,
      paths: {
        wa: areaD(yWa, yBase),
        fb: areaD(yFb, yWa),
        insta: areaD(yIn, yFb),
      },
      lines: {
        wa: lineD(yWa),
        fb: lineD(yFb),
        insta: lineD(yIn),
      },
    };
  }, [m.areaDaySamples]);

  const [tooltipDayIndex, setTooltipDayIndex] = useState<number | null>(null);

  const showTooltip = (x: number, y: number, content: React.ReactNode, dayIndex?: number) => {
    setTooltip({ x, y, content });
    setTooltipDayIndex(dayIndex ?? null);
  };

  const handleMouseMove = (e: React.MouseEvent, content: React.ReactNode, dayIndex?: number) => {
    showTooltip(e.clientX, e.clientY, content, dayIndex);
  };

  const handleChartTap = (e: React.MouseEvent, content: React.ReactNode, dayIndex?: number) => {
    e.stopPropagation();
    if (tooltipDayIndex === dayIndex) {
      setTooltip(null);
      setTooltipDayIndex(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    showTooltip(rect.left + rect.width / 2, rect.top, content, dayIndex);
  };

  const handleMouseLeave = () => {
    setTooltip(null);
    setTooltipDayIndex(null);
  };

  const onDocClick = useCallback((e: MouseEvent) => {
    if (!filterRef.current?.contains(e.target as Node)) {
      setFilterOpen(false);
    }
  }, []);

  useEffect(() => {
    if (!filterOpen) return;
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [filterOpen, onDocClick]);

  return (
    <div className={styles.pageShell}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          {t("dashboard.title")}
        </h1>
        <div className={styles.headerActions}>
          <div className={styles.filterWrap} ref={filterRef}>
            <button
              type="button"
              className={styles.filterBtn}
              aria-expanded={filterOpen}
              aria-haspopup="listbox"
              onClick={() => setFilterOpen((v) => !v)}
              id="dashboard-time-filter"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              {periodPhrase}
              <FilterChevron open={filterOpen} />
            </button>
            {filterOpen ? (
              <div className={styles.filterMenu} role="listbox" aria-labelledby="dashboard-time-filter">
                {PERIOD_ORDER.map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={period === key}
                    className={`${styles.filterOption} ${period === key ? styles.filterOptionActive : ""}`}
                    onClick={() => {
                      setPeriod(key);
                      setFilterOpen(false);
                    }}
                  >
                    {t(PERIOD_KEYS[key])}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className={styles.exportBtn}
            onClick={() => void handleExportReport()}
            disabled={exporting}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {t("dashboard.exportReport")}
          </button>
        </div>
      </div>
      <QueryBoundary
        isLoading={pageQuery.isLoading}
        isError={pageQuery.isError}
        errorMessage={pageQuery.errorMessage}
        isEmpty={false}
        skeletonRows={12}
      >
      <div className={styles.grid} id="dashboard-page">

        {/* ─── ROW 1 — 4 top KPI cards ─── */}
        <Link href="/customer-support" className={`${styles.card} ${styles.cardHighlight} ${styles.r1c1} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.totalConversations")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.bigNum}>{formatInt(m.conversations)}</span>
          <span className={styles.sub}>{t("dashboard.totalConversationsSub", { period: periodPhrase })}</span>
        </Link>

        <Link href="/qualifications" className={`${styles.card} ${styles.r1c2} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.qualifiedLeads")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.bigNum}>{formatInt(m.qualified)}</span>
          <span className={styles.sub}>{t("dashboard.passedCriteria", { period: periodPhrase })}</span>
        </Link>

        <Link href="/qualifications" className={`${styles.card} ${styles.r1c3} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.notQualified")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.bigNum}>{formatInt(m.notQualified)}</span>
          <span className={styles.sub}>{t("dashboard.failedCriteria", { period: periodPhrase })}</span>
        </Link>

        <Link href="/qualifications" className={`${styles.card} ${styles.r1c4} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.pendingInProgress")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.bigNum}>{formatInt(m.pending)}</span>
          <span className={styles.sub}>{t("dashboard.awaitingOfficer", { period: periodPhrase })}</span>
        </Link>

        {/* ─── ROW 2–3 — Middle section ─── */}
        <Link href="/ai-responses" className={`${styles.card} ${styles.r2c1} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.avgResponseTime")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.bigNum}>{m.avgResponseMin.toFixed(1)}</span>
          <span className={styles.sub}>{t("dashboard.minutes", { period: periodPhrase })}</span>
        </Link>

        <Link href="/customer-support" className={`${styles.card} ${styles.r2c2} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.openComplaints")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.bigNum}>{formatInt(m.openComplaints)}</span>
          <span className={styles.sub}>{t("dashboard.escalatedSupport", { period: periodPhrase })}</span>
        </Link>

        <Link href="/customer-support" className={`${styles.card} ${styles.r2c3} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <span className={styles.cardTitle}>{t("dashboard.conversationsByChannel")}</span>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <span className={styles.sub}>{t("dashboard.allInboxes", { period: periodPhrase })}</span>
          <div className={styles.barChart}>
            <div className={styles.barY}>
              {barYTicks.map((v) => (
                <span key={v}>{formatInt(v)}</span>
              ))}
            </div>
            <div className={styles.bars}>
              {channelBars.map((b) => (
                <div
                  key={b.label}
                  className={styles.barCol}
                  onMouseMove={(e) => handleMouseMove(e, <div><strong>{channelLabel(b.label)}</strong><br />{t("dashboard.conversationsCount", { count: formatInt(b.val) })}</div>)}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className={styles.barTrack}>
                    <div className={styles.barFill} style={{ height: `${b.h}%` }} />
                  </div>
                  <span className={styles.barLbl}>{channelLabel(b.label)}</span>
                </div>
              ))}
            </div>
          </div>
        </Link>

        {/* Cols 1-2: Donut — Qualified vs Not Qualified */}
        <Link href="/qualifications" className={`${styles.card} ${styles.r3c1} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <div>
              <span className={styles.cardTitle}>{t("dashboard.qualifiedVsNot")}</span>
              <span className={styles.sub}>{t("dashboard.leadDistribution", { period: periodPhrase })}</span>
            </div>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <div className={styles.donutRow}>
            <div className={styles.donutWrap}>
              <svg viewBox="0 0 120 120" className={styles.donutSvg}>
                <circle cx="60" cy="60" r={DONUT_R} fill="none" stroke="var(--content-border)" strokeWidth="16" />
                <circle
                  cx="60"
                  cy="60"
                  r={DONUT_R}
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="16"
                  strokeDasharray={`${donutSegments.qLen} ${DONUT_C - donutSegments.qLen}`}
                  strokeDashoffset="0"
                  transform="rotate(-90 60 60)"
                  onMouseMove={(e) => handleMouseMove(e, <div><strong>{t("dashboard.qualified")}</strong><br />{t("dashboard.leadsCount", { count: formatInt(m.qualified) })}</div>)}
                  onMouseLeave={handleMouseLeave}
                  style={{ cursor: "crosshair" }}
                />
                <circle
                  cx="60"
                  cy="60"
                  r={DONUT_R}
                  fill="none"
                  stroke="var(--brand-secondary)"
                  strokeWidth="16"
                  strokeDasharray={`${donutSegments.nqLen} ${DONUT_C - donutSegments.nqLen}`}
                  strokeDashoffset={-donutSegments.qLen}
                  transform="rotate(-90 60 60)"
                  onMouseMove={(e) => handleMouseMove(e, <div><strong>{t("dashboard.notQualified")}</strong><br />{t("dashboard.leadsCount", { count: formatInt(m.notQualified) })}</div>)}
                  onMouseLeave={handleMouseLeave}
                  style={{ cursor: "crosshair" }}
                />
                <circle
                  cx="60"
                  cy="60"
                  r={DONUT_R}
                  fill="none"
                  stroke="var(--text-muted)"
                  strokeWidth="16"
                  strokeDasharray={`${donutSegments.pLen} ${DONUT_C - donutSegments.pLen}`}
                  strokeDashoffset={-(donutSegments.qLen + donutSegments.nqLen)}
                  transform="rotate(-90 60 60)"
                  onMouseMove={(e) => handleMouseMove(e, <div><strong>{t("dashboard.pending")}</strong><br />{t("dashboard.leadsCount", { count: formatInt(m.pending) })}</div>)}
                  onMouseLeave={handleMouseLeave}
                  style={{ cursor: "crosshair" }}
                />
              </svg>
              <span className={styles.donutPct}>{donutSegments.pct}%</span>
            </div>
            <div className={styles.legend}>
              <div className={styles.legendRow}>
                <span className={styles.dot} style={{ background: "var(--brand-primary)" }} />
                <span className={styles.legendLbl}>{t("dashboard.qualified")}</span>
                <span className={styles.legendVal}>{formatInt(m.qualified)}</span>
              </div>
              <div className={styles.legendRow}>
                <span className={styles.dot} style={{ background: "var(--brand-secondary)" }} />
                <span className={styles.legendLbl}>{t("dashboard.notQualified")}</span>
                <span className={styles.legendVal}>{formatInt(m.notQualified)}</span>
              </div>
              <div className={styles.legendRow}>
                <span className={styles.dot} style={{ background: "var(--text-muted)" }} />
                <span className={styles.legendLbl}>{t("dashboard.pending")}</span>
                <span className={styles.legendVal}>{formatInt(m.pending)}</span>
              </div>
            </div>
          </div>
        </Link>

        {/* ─── ROW 4 — Recent Activity + Daily Volume ─── */}
        <Link href="/customer-support" className={`${styles.card} ${styles.r4c1} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <div>
              <span className={styles.cardTitle}>{t("dashboard.recentActivity")}</span>
              <span className={styles.sub}>{t("dashboard.latestConversations")}</span>
            </div>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <div className={styles.actList}>
            {m.recentActivity.map((a, i) => (
              <div key={`${a.name}-${i}`} className={styles.actItem}>
                <div className={styles.actAvatar}>
                  {a.name.split(" ").map((n) => n[0]).join("")}
                </div>
                <div className={styles.actBody}>
                  <div className={styles.actTop}>
                    <span className={styles.actName}>{a.name}</span>
                    <span className={styles.actTime}>{a.time}</span>
                  </div>
                  <div className={styles.actBot}>
                    <span className={styles.actSnip}>{a.snippet}</span>
                    <StatusPill status={a.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Link>

        <Link href="/reports" className={`${styles.card} ${styles.r4c2} ${styles.cardLink}`}>
          <div className={styles.cardHead}>
            <div>
              <span className={styles.cardTitle}>{t("dashboard.dailyVolume")}</span>
              <span className={styles.sub}>{t("dashboard.byChannelSegments", { period: lastWeekPhrase })}</span>
            </div>
            <span className={styles.arrow}><ArrowUpRight /></span>
          </div>
          <div className={styles.chLegend}>
            {[
              { n: "Instagram", c: "var(--brand-primary)" },
              { n: "Facebook", c: "var(--brand-secondary)" },
              { n: "Whatsapp", c: "var(--brand-primary-dark)" },
            ].map((ch) => (
              <div key={ch.n} className={styles.chItem}>
                <span className={styles.chDot} style={{ background: ch.c }} />
                <span>{channelLabel(ch.n)}</span>
              </div>
            ))}
          </div>
          <div className={styles.areaWrap}>
            <div className={styles.areaY}>
              {volumeChart.yTicks.map((v) => (
                <span key={v}>{formatInt(v)}</span>
              ))}
            </div>
            <div className={styles.areaSvgWrap}>
              <svg width="100%" height="100%" viewBox="0 0 500 180" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand-secondary)" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="var(--brand-secondary)" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand-primary-dark)" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="var(--brand-primary-dark)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={volumeChart.paths.insta} fill="url(#g1)" />
                <path d={volumeChart.paths.fb} fill="url(#g2)" />
                <path d={volumeChart.paths.wa} fill="url(#g3)" />
                <path d={volumeChart.lines.insta} fill="none" stroke="var(--brand-primary)" strokeWidth="2" />
                <path d={volumeChart.lines.fb} fill="none" stroke="var(--brand-secondary)" strokeWidth="1.5" />
                <path d={volumeChart.lines.wa} fill="none" stroke="var(--brand-primary-dark)" strokeWidth="1.5" />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex" }}>
                {m.areaDaySamples.map((d, idx) => {
                  const tooltipContent = (
                    <div>
                      <strong>{d.day}</strong>
                      <br />
                      {channelLabel("Whatsapp")}: {formatInt(d.wa)}
                      <br />
                      {channelLabel("Facebook")}: {formatInt(d.fb)}
                      <br />
                      {channelLabel("Instagram")}: {formatInt(d.insta)}
                    </div>
                  );
                  return (
                    <div
                      key={`${d.day}-${idx}`}
                      style={{ flex: 1, cursor: "crosshair" }}
                      onMouseMove={(e) => handleMouseMove(e, tooltipContent, idx)}
                      onClick={(e) => handleChartTap(e, tooltipContent, idx)}
                      onMouseLeave={handleMouseLeave}
                    />
                  );
                })}
              </div>
            </div>
          </div>
          <div className={styles.areaX}>
            {m.areaDaySamples.map((d, idx) => (
              <span key={`${d.day}-x-${idx}`}>{d.day.slice(0, 3)}</span>
            ))}
          </div>
        </Link>
        {tooltip ? (
          <div
            style={{
              position: "fixed",
              left: tooltip.x,
              top: tooltip.y - 15,
              transform: "translate(-50%, -100%)",
              backgroundColor: "#171717",
              color: "#fff",
              padding: "8px 12px",
              borderRadius: "6px",
              fontSize: "12px",
              pointerEvents: "none",
              zIndex: 9999,
              whiteSpace: "pre-wrap",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              border: "1px solid rgba(255,255,255,0.1)",
              lineHeight: 1.4,
            }}
          >
            {tooltip.content}
          </div>
        ) : null}
      </div>
      </QueryBoundary>
    </div>
  );
}
