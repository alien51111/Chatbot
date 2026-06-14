"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type ReportFilters,
  type ReportTabId,
} from "@/features/reports/services/reportPanelData";
import type { ReportAgentRow, ReportsSnapshot } from "@/features/reports/services/reportsApi";
import { downloadExcelCompatibleCsv } from "@/features/reports/services/exportTableExcel";
import { ReportPeakHeatmap } from "@/features/reports/components/ReportPeakHeatmap";
import { ReportVolumeChart } from "@/features/reports/components/ReportVolumeChart";
import { DownloadIcon } from "@/components/icons";
import { InfoHint } from "@/components/InfoHint";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { REPORT_TAB_KEYS, type TranslationKey } from "@/lib/i18n/translations";
import { QueryBoundary } from "@/features/layout";
import styles from "./reportPanel.module.css";

const LIME = "#c9d63c";
const NOT_QUALIFIED_GRAY = "#9ca3af";

function exportFileSuffix(filters: ReportFilters): string {
  return `${filters.startISO}_${filters.endISO}`;
}

type ConversationBarRow = {
  label: string;
  labelFull: string;
  qualified: number;
  notQualified: number;
};

type ConversionPoint = {
  label: string;
  labelFull: string;
  pct: number;
  assessed: number;
  qualified: number;
  x: number;
  y: number;
};

/** Shared line-plot geometry: wide right padding so last-point callouts are not clipped. */
function useConversionLineGeometry(
  series: { label: string; labelFull: string; pct: number; assessed: number; qualified: number }[],
  vb: { w: number; h: number },
  pad: { l: number; r: number; t: number; b: number },
  xGutter: number
): { innerW: number; innerH: number; pad: typeof pad; pts: ConversionPoint[] } {
  return useMemo(() => {
    const innerW = vb.w - pad.l - pad.r;
    const innerH = vb.h - pad.t - pad.b;
    const plotW = Math.max(8, innerW - 2 * xGutter);
    const n = series.length;
    const pts = series.map((p, i) => {
      const x =
        n <= 1 ? pad.l + xGutter + plotW / 2 : pad.l + xGutter + (i / (n - 1)) * plotW;
      const y = pad.t + innerH - (p.pct / 100) * innerH;
      return { ...p, x, y };
    });
    return { innerW, innerH, pad, pts };
  }, [series, vb.w, vb.h, pad.l, pad.r, pad.t, pad.b, xGutter]);
}

function clampTooltipPosition(
  wrap: HTMLElement | null,
  clientX: number,
  clientY: number,
  tipW: number,
  tipH: number,
  offsetX: number,
  offsetY: number
): { left: number; top: number } {
  if (!wrap) return { left: 0, top: 0 };
  const r = wrap.getBoundingClientRect();
  let left = clientX - r.left + offsetX;
  let top = clientY - r.top + offsetY;
  const padPx = 8;
  if (left + tipW > r.width - padPx) left = clientX - r.left - tipW - offsetX;
  if (left < padPx) left = padPx;
  if (top + tipH > r.height - padPx) top = clientY - r.top - tipH - offsetY;
  if (top < padPx) top = padPx;
  return { left, top };
}

type Props = {
  open: boolean;
  onClose: () => void;
  filters: ReportFilters;
  activeTab: ReportTabId;
  onTabChange: (t: ReportTabId) => void;
  report?: ReportsSnapshot | null;
  isReportLoading?: boolean;
  isReportError?: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
};

const TAB_IDS: ReportTabId[] = ["overview", "volume", "channel", "geographic", "agent"];

function agentStatusLabel(row: ReportAgentRow, t: (key: TranslationKey) => string) {
  const map = {
    top: "reports.agentStatus.top",
    ok: "reports.agentStatus.ok",
    warn: "reports.agentStatus.warn",
    bad: "reports.agentStatus.bad",
  } as const;
  return t(map[row.statusTone]);
}

function formatGeneratedAt(iso: string | undefined, locale: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(locale === "ar" ? "ar-IQ" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SectionTitleWithHint({ title, hintKey }: { title: string; hintKey: TranslationKey }) {
  const { t } = useLanguage();
  return (
    <div className={styles.sectionHeader}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <InfoHint hint={t(hintKey)} label={title} placement="bottom" size={12} />
    </div>
  );
}

export function ReportDetailPanel({
  open,
  onClose,
  filters,
  activeTab,
  onTabChange,
  report,
  isReportLoading = false,
  isReportError = false,
  onRefresh,
  isRefreshing = false,
}: Props) {
  const { t, formatNumber, locale } = useLanguage();
  const formatInt = formatNumber;
  const agentRows = report?.agentRows ?? [];
  const geographic = report?.geographic ?? {
    byBranch: [],
    byRegion: [],
    totalQualified: 0,
    totalAssessed: 0,
  };

  const [barTip, setBarTip] = useState<{ left: number; top: number; lines: string[] } | null>(null);
  const [lineTipOv, setLineTipOv] = useState<{ left: number; top: number; lines: string[] } | null>(null);

  const barWrapRef = useRef<HTMLDivElement>(null);
  const lineOvRef = useRef<HTMLDivElement>(null);

  const barVb = { w: 520, h: 232 };
  const barPadX = 44;
  const barPlotTop = 20;
  const barPlotBottom = 158;
  const barMaxPlotH = barPlotBottom - barPlotTop;
  const base = barPlotBottom;
  const monthLabelY = 172;
  const legendY = 198;
  const barChartH = barVb.h;
  const conversationBars = report?.conversationBars ?? [];
  const conversionLine = report?.conversionLine ?? [];
  const volumeSeries = report?.volumeSeries ?? [];
  const peakHoursHeatmap = report?.peakHoursHeatmap ?? { grid: [], max: 1 };
  const funnel = report?.funnel;
  const maxBar =
    conversationBars.reduce((m, b) => Math.max(m, b.qualified + b.notQualified), 0) || 1;
  const nBar = Math.max(1, conversationBars.length);
  const plotInnerW = barVb.w - 2 * barPadX;
  const groupW = plotInnerW / nBar;
  const innerW = 14;
  const barGap = 4;
  const pairW = innerW * 2 + barGap;
  const legendCenterX = barVb.w / 2;

  const lineVb = { w: 500, h: 248 };
  const linePadOv = { l: 44, r: 64, t: 18, b: 50 };
  const lineGeoOv = useConversionLineGeometry(conversionLine, lineVb, linePadOv, 14);

  const showBarTip = useCallback(
    (e: React.MouseEvent, b: ConversationBarRow) => {
      const total = b.qualified + b.notQualified;
      const lines = [
        b.labelFull,
        `Qualified: ${formatInt(b.qualified)}`,
        `Not qualified: ${formatInt(b.notQualified)}`,
        `Total assessed: ${formatInt(total)}`,
      ];
      const pos = clampTooltipPosition(barWrapRef.current, e.clientX, e.clientY, 196, 88, 10, -72);
      setBarTip({ ...pos, lines });
    },
    []
  );

  const moveLineTip = useCallback(
    (
      e: React.MouseEvent<SVGSVGElement>,
      pts: ConversionPoint[],
      wrapRef: React.RefObject<HTMLDivElement | null>,
      setTip: React.Dispatch<React.SetStateAction<{ left: number; top: number; lines: string[] } | null>>
    ) => {
      const svg = e.currentTarget;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const cur = pt.matrixTransform(ctm.inverse());
      let bestI = 0;
      let bestD = Infinity;
      pts.forEach((p, i) => {
        const d = Math.abs(p.x - cur.x);
        if (d < bestD) {
          bestD = d;
          bestI = i;
        }
      });
      const thresh = 500 / Math.max(4, pts.length * 1.6);
      if (bestD > thresh || pts.length === 0) {
        setTip(null);
        return;
      }
      const hit = pts[bestI];
      if (!hit) {
        setTip(null);
        return;
      }
      const lines = [
        hit.labelFull,
        `Conversion: ${hit.pct}%`,
        `Qualified: ${formatInt(hit.qualified)} / assessed: ${formatInt(hit.assessed)}`,
      ];
      const pos = clampTooltipPosition(wrapRef.current, e.clientX, e.clientY, 220, 76, 12, -80);
      setTip({ ...pos, lines });
    },
    []
  );

  const yTicks = [0, 25, 50, 75, 100];

  useEffect(() => {
    setBarTip(null);
    setLineTipOv(null);
  }, [activeTab, open]);

  if (!open) return null;

  if (!report) {
    return (
      <div className={styles.layer} role="dialog" aria-modal="true" aria-labelledby="report-panel-title">
        <button type="button" className={styles.backdrop} onClick={onClose} aria-label={t("reports.panel.close")} />
        <div className={styles.shell}>
          <QueryBoundary
            isLoading={isReportLoading}
            isError={isReportError}
            errorMessage={t("queryBoundary.errorDefault")}
            isEmpty={false}
            skeletonRows={8}
          >
            <div className={styles.body} />
          </QueryBoundary>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.layer} role="dialog" aria-modal="true" aria-labelledby="report-panel-title">
      <button type="button" className={styles.backdrop} onClick={onClose} aria-label={t("reports.panel.close")} />
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.heroMain}>
            <h2 id="report-panel-title" className={styles.heroTitle}>
              {t("reports.panel.title")}
            </h2>
            <p className={styles.heroMeta}>
              <span className={styles.heroDates}>{report.rangeLabel}</span>
              <span className={styles.heroDot} aria-hidden>
                ·
              </span>
              <span className={styles.heroFilters}>{report.filterChips}</span>
            </p>
            <div className={styles.panelMetaRow}>
              <span className={styles.panelUpdated}>
                {t("reports.lastUpdated", { time: formatGeneratedAt(report.generatedAt, locale) })}
              </span>
              {onRefresh ? (
                <button
                  type="button"
                  className={styles.panelRefreshBtn}
                  onClick={onRefresh}
                  disabled={isRefreshing}
                >
                  {isRefreshing ? t("reports.refreshing") : t("reports.refresh")}
                </button>
              ) : null}
            </div>
          </div>
        </header>

        <nav className={styles.tabs} aria-label={t("reports.panel.sections")}>
          {TAB_IDS.map((tabId) => (
            <button
              key={tabId}
              type="button"
              className={`${styles.tab} ${activeTab === tabId ? styles.tabActive : ""}`}
              onClick={() => onTabChange(tabId)}
            >
              {t(REPORT_TAB_KEYS[tabId])}
            </button>
          ))}
        </nav>

        <div className={styles.body}>
          <QueryBoundary
            isLoading={isReportLoading}
            isError={isReportError}
            errorMessage={t("queryBoundary.errorDefault")}
            isEmpty={false}
            skeletonRows={8}
          >
          {activeTab === "overview" && (
            <>
              <div className={styles.kpiGrid}>
                <div className={styles.kpiCard}>
                  <p className={styles.kpiLab}>{t("reports.kpi.totalConversations")}</p>
                  <p className={styles.kpiVal}>{formatInt(report.kpi.totalConversations)}</p>
                  <p
                    className={`${styles.kpiTrend} ${
                      report.kpi.totalTrend.up === report.kpi.totalTrend.positiveIsGood ? styles.kpiGood : styles.kpiBad
                    }`}
                  >
                    {report.kpi.totalTrend.label}
                  </p>
                </div>
                <div className={styles.kpiCard}>
                  <p className={styles.kpiLab}>{t("reports.kpi.qualifiedLeads")}</p>
                  <p className={styles.kpiVal}>{formatInt(report.kpi.qualifiedLeads)}</p>
                  <p
                    className={`${styles.kpiTrend} ${
                      report.kpi.qualifiedTrend.up === report.kpi.qualifiedTrend.positiveIsGood
                        ? styles.kpiGood
                        : styles.kpiBad
                    }`}
                  >
                    {report.kpi.qualifiedTrend.label}
                  </p>
                </div>
                <div className={styles.kpiCard}>
                  <p className={styles.kpiLab}>{t("reports.kpi.conversionRate")}</p>
                  <p className={styles.kpiVal}>{formatInt(report.kpi.conversionRatePct)}%</p>
                  <p
                    className={`${styles.kpiTrend} ${
                      report.kpi.conversionTrend.up === report.kpi.conversionTrend.positiveIsGood
                        ? styles.kpiGood
                        : styles.kpiBad
                    }`}
                  >
                    {report.kpi.conversionTrend.label}
                  </p>
                </div>
                <div className={styles.kpiCard}>
                  <p className={styles.kpiLab}>{t("reports.kpi.avgResponse")}</p>
                  <p className={styles.kpiVal}>{report.kpi.avgResponseLabel}</p>
                  <p
                    className={`${styles.kpiTrend} ${
                      report.kpi.responseTrend.up !== report.kpi.responseTrend.positiveIsGood ? styles.kpiGood : styles.kpiBad
                    }`}
                  >
                    {report.kpi.responseTrend.label}
                  </p>
                </div>
              </div>

              <div className={styles.chartRow}>
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>{t("reports.chart.conversationsMonth")}</h3>
                  <p className={styles.chartCaption}>{t("reports.chart.conversationsMonthCaption")}</p>
                  <div
                    ref={barWrapRef}
                    className={styles.chartInteractive}
                    onMouseLeave={() => setBarTip(null)}
                  >
                    <svg
                      className={styles.chartSvg}
                      viewBox={`0 0 ${barVb.w} ${barChartH}`}
                      preserveAspectRatio="xMidYMid meet"
                      role="img"
                      aria-label="Qualified and not qualified assessments by month"
                    >
                      {conversationBars.map((b, i) => {
                        const groupCenterX = barPadX + i * groupW + groupW / 2;
                        const x0 = groupCenterX - pairW / 2;
                        const qh = (b.qualified / maxBar) * barMaxPlotH;
                        const nqh = (b.notQualified / maxBar) * barMaxPlotH;
                        const hitX = groupCenterX - pairW / 2 - 6;
                        const hitW = pairW + 12;
                        const hitH = base - barPlotTop;
                        return (
                          <g key={b.label + i}>
                            <rect
                              x={hitX}
                              y={barPlotTop}
                              width={hitW}
                              height={Math.max(hitH, 0)}
                              fill="transparent"
                              className={styles.chartHit}
                              onMouseEnter={(e) => showBarTip(e, b)}
                              onMouseMove={(e) => showBarTip(e, b)}
                            />
                            <rect
                              x={x0}
                              y={base - qh}
                              width={innerW}
                              height={Math.max(qh, 0)}
                              rx={3}
                              fill={LIME}
                            />
                            <rect
                              x={x0 + innerW + barGap}
                              y={base - nqh}
                              width={innerW}
                              height={Math.max(nqh, 0)}
                              rx={3}
                              fill={NOT_QUALIFIED_GRAY}
                            />
                            <text x={groupCenterX} y={monthLabelY} textAnchor="middle" className={styles.chartAxis}>
                              {b.label}
                            </text>
                          </g>
                        );
                      })}
                      <g transform={`translate(${legendCenterX}, ${legendY})`}>
                        <g transform="translate(-72, 0)">
                          <rect x={-5} y={-1} width={10} height={10} fill={LIME} rx={2} />
                          <text x={10} y={8} textAnchor="start" className={styles.chartLegend}>
                            {t("reports.chart.qualified")}
                          </text>
                        </g>
                        <g transform="translate(24, 0)">
                          <rect x={-5} y={-1} width={10} height={10} fill={NOT_QUALIFIED_GRAY} rx={2} />
                          <text x={10} y={8} textAnchor="start" className={styles.chartLegend}>
                            {t("reports.chart.notQualified")}
                          </text>
                        </g>
                      </g>
                    </svg>
                    {barTip && (
                      <div className={styles.chartTooltip} style={{ left: barTip.left, top: barTip.top }}>
                        {barTip.lines.map((line, idx) => (
                          <div key={idx} className={idx === 0 ? styles.chartTooltipTitle : styles.chartTooltipLine}>
                            {line}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>{t("reports.chart.conversion")}</h3>
                  <p className={styles.chartCaption}>{t("reports.chart.conversionCaption")}</p>
                  <div
                    ref={lineOvRef}
                    className={styles.chartInteractive}
                    onMouseLeave={() => setLineTipOv(null)}
                  >
                    <svg
                      className={styles.chartSvg}
                      viewBox={`0 0 ${lineVb.w} ${lineVb.h}`}
                      preserveAspectRatio="xMidYMid meet"
                      role="img"
                      aria-label="Conversion rate by month"
                      onMouseMove={(e) => moveLineTip(e, lineGeoOv.pts, lineOvRef, setLineTipOv)}
                      onMouseLeave={() => setLineTipOv(null)}
                    >
                      {yTicks.map((v) => {
                        const y = linePadOv.t + lineGeoOv.innerH - (v / 100) * lineGeoOv.innerH;
                        return (
                          <g key={v}>
                            <line
                              x1={linePadOv.l}
                              y1={y}
                              x2={lineVb.w - linePadOv.r}
                              y2={y}
                              stroke="#ecece8"
                              strokeWidth={v === 0 ? 1.5 : 1}
                              strokeDasharray={v === 0 ? undefined : "3 4"}
                            />
                            <text x={linePadOv.l - 8} y={y + 4} textAnchor="end" className={styles.chartAxisY}>
                              {v}%
                            </text>
                          </g>
                        );
                      })}
                      {lineGeoOv.pts.map((p, i) => (
                        <text
                          key={`mo-${p.label}-${i}`}
                          x={p.x}
                          y={lineVb.h - 12}
                          textAnchor="middle"
                          className={styles.chartAxis}
                        >
                          {p.label}
                        </text>
                      ))}
                      <polyline
                        fill="none"
                        stroke={LIME}
                        strokeWidth={2.5}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={lineGeoOv.pts.map((p) => `${p.x},${p.y}`).join(" ")}
                      />
                      {lineGeoOv.pts.map((p, i) => (
                        <circle key={`dot-${i}`} cx={p.x} cy={p.y} r={5} fill="#fff" stroke={LIME} strokeWidth={2} />
                      ))}
                    </svg>
                    {lineTipOv && (
                      <div className={styles.chartTooltip} style={{ left: lineTipOv.left, top: lineTipOv.top }}>
                        {lineTipOv.lines.map((line, idx) => (
                          <div key={idx} className={idx === 0 ? styles.chartTooltipTitle : styles.chartTooltipLine}>
                            {line}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {funnel ? (
                <section className={styles.tableSection}>
                  <SectionTitleWithHint title={t("reports.outcomes.title")} hintKey="reports.hint.outcomes" />
                  <div className={styles.funnelGrid}>
                    <article className={styles.funnelCard}>
                      <span className={styles.funnelLab}>{t("reports.table.assessed")}</span>
                      <span className={styles.funnelVal}>{formatInt(funnel.assessed)}</span>
                    </article>
                    <article className={styles.funnelCard}>
                      <span className={styles.funnelLab}>{t("reports.kpi.qualifiedLeads")}</span>
                      <span className={styles.funnelVal}>{formatInt(funnel.qualified)}</span>
                    </article>
                    <article className={styles.funnelCard}>
                      <span className={styles.funnelLab}>{t("reports.chart.notQualified")}</span>
                      <span className={styles.funnelVal}>{formatInt(funnel.notQualified)}</span>
                    </article>
                    <article className={styles.funnelCard}>
                      <span className={styles.funnelLab}>{t("qual.stat.pending")}</span>
                      <span className={styles.funnelVal}>{formatInt(funnel.pending)}</span>
                    </article>
                    <article className={styles.funnelCard}>
                      <span className={styles.funnelLab}>{t("reports.outcomes.loanAccepted")}</span>
                      <span className={styles.funnelVal}>{formatInt(funnel.offerAccepted)}</span>
                    </article>
                  </div>
                </section>
              ) : null}

              <section className={styles.tableSection}>
                <h3 className={styles.tableTitle}>{t("reports.topAgents")}</h3>
                <div className={styles.tableInPanel}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>{t("reports.table.agent")}</th>
                        <th>{t("reports.table.conversations")}</th>
                        <th>{t("reports.table.resolved")}</th>
                        <th>{t("reports.table.escalated")}</th>
                        <th>{t("reports.table.avgResponse")}</th>
                        <th>{t("reports.table.resolutionRate")}</th>
                        <th>{t("reports.table.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {agentRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className={styles.tableEmpty}>
                            {t("reports.empty.agents")}
                          </td>
                        </tr>
                      ) : (
                        agentRows.map((r) => (
                          <tr key={r.agent}>
                            <td>{r.agent}</td>
                            <td>{formatInt(r.conversations)}</td>
                            <td>{formatInt(r.resolved)}</td>
                            <td>{formatInt(r.escalated)}</td>
                            <td>{r.avgResponseLabel}</td>
                            <td>{r.qualificationRatePct}%</td>
                            <td>
                              <span className={`${styles.badge} ${styles[`badge_${r.statusTone}`]}`}>
                                {agentStatusLabel(r, t)}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {activeTab === "volume" && (
            <div className={styles.altPane}>
              <SectionTitleWithHint title={t(REPORT_TAB_KEYS.volume)} hintKey="reports.hint.volume" />
              <div className={styles.chartCard}>
                <h3 className={styles.chartTitle}>{t("reports.volume.title")}</h3>
                <p className={styles.chartCaption}>{t("reports.volume.subtitle")}</p>
                <ReportVolumeChart series={volumeSeries} />
              </div>
              <section className={styles.tableSection}>
                <h3 className={styles.tableTitle}>{t("reports.heatmap.title")}</h3>
                <ReportPeakHeatmap grid={peakHoursHeatmap.grid} max={peakHoursHeatmap.max} />
              </section>
            </div>
          )}

          {activeTab === "channel" && (
            <div className={styles.altPane}>
              <SectionTitleWithHint title={t(REPORT_TAB_KEYS.channel)} hintKey="reports.hint.channel" />
              <div className={styles.tableToolbar}>
                <button
                  type="button"
                  className={styles.tableExportBtn}
                  onClick={() =>
                    downloadExcelCompatibleCsv(
                      `vitas_channel_performance_${exportFileSuffix(filters)}`,
                      ["Channel", "Conversations", "Qualified leads", "Qual. rate (%)"],
                      report.channelPerformance.map((r) => [
                        r.channel,
                        r.conversations,
                        r.qualified,
                        r.qualRatePct,
                      ])
                    )
                  }
                >
                  <DownloadIcon size={14} /> {t("reports.exportExcel")}
                </button>
              </div>
              <div className={styles.tableInPanel}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{t("reports.table.channel")}</th>
                      <th>{t("reports.table.conversations")}</th>
                      <th>{t("reports.table.qualLeads")}</th>
                      <th>{t("reports.table.qualRateShort")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.channelPerformance.map((r) => (
                      <tr key={r.channel}>
                        <td>{r.channel}</td>
                        <td>{formatInt(r.conversations)}</td>
                        <td>{formatInt(r.qualified)}</td>
                        <td>{r.qualRatePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "geographic" && (
            <div className={styles.altPane}>
              <SectionTitleWithHint title={t(REPORT_TAB_KEYS.geographic)} hintKey="reports.hint.geographic" />
              <div className={styles.geoSummary}>
                <span className={styles.geoSummaryStat}>
                  {t("reports.geo.qualified", { count: formatInt(geographic.totalQualified) })}
                </span>
                <span className={styles.geoSummarySep} aria-hidden>
                  ·
                </span>
                <span className={styles.geoSummaryStat}>
                  {t("reports.geo.assessed", { count: formatInt(geographic.totalAssessed) })}
                </span>
              </div>

              <div className={styles.geoBlock}>
                <h3 className={styles.subSectionTitle}>{t("reports.geo.byBranch")}</h3>
                <div className={styles.tableToolbar}>
                  <button
                    type="button"
                    className={styles.tableExportBtn}
                    onClick={() =>
                      downloadExcelCompatibleCsv(
                        `vitas_geographic_by_branch_${exportFileSuffix(filters)}`,
                        ["Branch", "Assessed", "Qualified", "Qual. rate (%)", "Share of qualified (%)"],
                        geographic.byBranch.map((r) => {
                          const share =
                            geographic.totalQualified > 0
                              ? Math.round((r.qualified / geographic.totalQualified) * 100)
                              : "";
                          return [r.label, r.assessed, r.qualified, r.qualRatePct, share === "" ? "" : share];
                        })
                      )
                    }
                  >
                    <DownloadIcon size={14} /> {t("reports.exportExcel")}
                  </button>
                </div>
                <div className={styles.tableInPanel}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>{t("reports.table.branch")}</th>
                        <th>{t("reports.table.assessed")}</th>
                        <th>{t("reports.table.qualLeads")}</th>
                        <th>{t("reports.table.qualRateShort")}</th>
                        <th>{t("reports.table.shareQualified")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {geographic.byBranch.length === 0 ? (
                        <tr>
                          <td colSpan={5} className={styles.tableEmpty}>
                            {t("reports.empty.geo")}
                          </td>
                        </tr>
                      ) : (
                        geographic.byBranch.map((r) => {
                          const share =
                            geographic.totalQualified > 0
                              ? Math.round((r.qualified / geographic.totalQualified) * 100)
                              : 0;
                          return (
                            <tr key={r.label}>
                              <td>{r.label}</td>
                              <td>{formatInt(r.assessed)}</td>
                              <td>{formatInt(r.qualified)}</td>
                              <td>{r.qualRatePct}%</td>
                              <td>{geographic.totalQualified > 0 ? `${share}%` : "—"}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={styles.geoBlock}>
                <h3 className={styles.subSectionTitle}>{t("reports.geo.byRegion")}</h3>
                <div className={styles.tableToolbar}>
                  <button
                    type="button"
                    className={styles.tableExportBtn}
                    onClick={() =>
                      downloadExcelCompatibleCsv(
                        `vitas_geographic_by_region_${exportFileSuffix(filters)}`,
                        ["Region", "Assessed", "Qualified", "Qual. rate (%)", "Share of qualified (%)"],
                        geographic.byRegion.map((r) => {
                          const share =
                            geographic.totalQualified > 0
                              ? Math.round((r.qualified / geographic.totalQualified) * 100)
                              : "";
                          return [r.label, r.assessed, r.qualified, r.qualRatePct, share === "" ? "" : share];
                        })
                      )
                    }
                  >
                    <DownloadIcon size={14} /> {t("reports.exportExcel")}
                  </button>
                </div>
                <div className={styles.tableInPanel}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>{t("reports.table.region")}</th>
                        <th>{t("reports.table.assessed")}</th>
                        <th>{t("reports.table.qualLeads")}</th>
                        <th>{t("reports.table.qualRateShort")}</th>
                        <th>{t("reports.table.shareQualified")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {geographic.byRegion.length === 0 ? (
                        <tr>
                          <td colSpan={5} className={styles.tableEmpty}>
                            {t("reports.empty.geo")}
                          </td>
                        </tr>
                      ) : (
                        geographic.byRegion.map((r) => {
                          const share =
                            geographic.totalQualified > 0
                              ? Math.round((r.qualified / geographic.totalQualified) * 100)
                              : 0;
                          return (
                            <tr key={r.label}>
                              <td>{r.label}</td>
                              <td>{formatInt(r.assessed)}</td>
                              <td>{formatInt(r.qualified)}</td>
                              <td>{r.qualRatePct}%</td>
                              <td>{geographic.totalQualified > 0 ? `${share}%` : "—"}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "agent" && (
            <div className={styles.altPane}>
              <SectionTitleWithHint title={t(REPORT_TAB_KEYS.agent)} hintKey="reports.hint.agent" />
              <div className={styles.tableToolbar}>
                <button
                  type="button"
                  className={styles.tableExportBtn}
                  onClick={() =>
                    downloadExcelCompatibleCsv(
                      `vitas_agent_performance_${exportFileSuffix(filters)}`,
                      ["Agent", "Conversations", "Resolved", "Escalated", "Avg. response", "Resolution rate (%)", "Status"],
                      agentRows.map((r) => [
                        r.agent,
                        r.conversations,
                        r.resolved,
                        r.escalated,
                        r.avgResponseLabel,
                        r.qualificationRatePct,
                        r.statusLabel,
                      ])
                    )
                  }
                >
                  <DownloadIcon size={14} /> {t("reports.exportExcel")}
                </button>
              </div>
              <div className={styles.tableInPanel}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{t("reports.table.agent")}</th>
                      <th>{t("reports.table.conversations")}</th>
                      <th>{t("reports.table.resolved")}</th>
                      <th>{t("reports.table.escalated")}</th>
                      <th>{t("reports.table.avgResponse")}</th>
                      <th>{t("reports.table.resolutionRate")}</th>
                      <th>{t("reports.table.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className={styles.tableEmpty}>
                          {t("reports.empty.agents")}
                        </td>
                      </tr>
                    ) : (
                      agentRows.map((r) => (
                        <tr key={r.agent}>
                          <td>{r.agent}</td>
                          <td>{formatInt(r.conversations)}</td>
                          <td>{formatInt(r.resolved)}</td>
                          <td>{formatInt(r.escalated)}</td>
                          <td>{r.avgResponseLabel}</td>
                          <td>{r.qualificationRatePct}%</td>
                          <td>
                            <span className={`${styles.badge} ${styles[`badge_${r.statusTone}`]}`}>
                              {agentStatusLabel(r, t)}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          </QueryBoundary>
        </div>
      </div>
    </div>
  );
}
