"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./QualificationsPage.module.css";
import { DownloadIcon, FilterIcon, SearchIcon } from "@/components/icons";
import {
  type Status,
  type Channel,
  type Period,
  type CriterionRow,
} from "@/features/qualifications/services/qualificationApplicants";
import {
  useLeadsQuery,
  useLeadFlowAnswersQuery,
  mapFlowAnswerRows,
} from "@/features/qualifications/services/qualificationsApi";
import { mapLeadToApplicant } from "@/features/qualifications/services/mapLeadToApplicant";
import {
  getQualificationVolumeSeries,
  getQualificationLeadsByChannel,
  getQualificationPreviousVolume,
  qualTrendLabel,
} from "@/features/qualifications/services/qualificationMetrics";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { QUAL_PERIOD_KEYS } from "@/lib/i18n/translations";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";

const BRAND_GREEN = "#c2cd23";
const NOT_QUALIFIED_RED = "#e05252";
const PENDING_GRAY = "#9ca3af";
const CHANNEL_BAR = {
  WhatsApp: "#25d366",
  Facebook: "#1877f2",
  Instagram: "#a855f7",
} as const;

const STATUS_OPTIONS: Array<Status | "All"> = ["All", "Qualified", "Not Qualified", "Pending"];
const CHANNEL_OPTIONS: Array<Channel | "All"> = ["All", "WhatsApp", "Facebook", "Instagram", "Website", "App"];

const QUAL_PERIOD_ORDER: Period[] = ["day", "week", "month"];

function FilterChevron({ open }: { open: boolean }) {
  return (
    <span className={styles.filterChevron} aria-hidden>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 0.15s ease" }}
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function buildSmoothLinePath(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) return "";
  const firstPoint = points[0];
  if (!firstPoint) return "";
  let d = `M ${firstPoint.x},${firstPoint.y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    if (!p0 || !p1) continue;
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx},${p0.y} ${cx},${p1.y} ${p1.x},${p1.y}`;
  }
  return d;
}

function polarToCartesian(cx: number, cy: number, radius: number, angle: number) {
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
}

function ringSegmentPath(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number
) {
  const startOuter = polarToCartesian(cx, cy, outerRadius, startAngle);
  const endOuter = polarToCartesian(cx, cy, outerRadius, endAngle);
  const startInner = polarToCartesian(cx, cy, innerRadius, startAngle);
  const endInner = polarToCartesian(cx, cy, innerRadius, endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${startInner.x} ${startInner.y}`,
    "Z",
  ].join(" ");
}

function channelShort(ch: Channel) {
  if (ch === "WhatsApp") return "WA";
  if (ch === "Facebook") return "FB";
  if (ch === "Instagram") return "IG";
  if (ch === "Website") return "Web";
  return "App";
}

function convBadgeStyle(channel: Channel): React.CSSProperties {
  switch (channel) {
    case "WhatsApp":
      return { background: "var(--channel-whatsapp-bg)", color: "#146c35" };
    case "Facebook":
      return { background: "var(--channel-facebook-bg)", color: "#0d4cbd" };
    case "Instagram":
      return { background: "var(--channel-instagram-bg)", color: "#b4234a" };
    case "Website":
      return { background: "var(--channel-website-bg)", color: "#4d5410" };
    default:
      return { background: "rgba(136,136,136,0.15)", color: "#444" };
  }
}

function scorePercent(rows: CriterionRow[]) {
  const passed = rows.filter((r) => r.pass).length;
  const n = rows.length || 1;
  return { passed, total: n, pct: Math.round((passed / n) * 100) };
}

export default function QualificationsPage() {
  const { t } = useLanguage();
  const leadsQuery = useLeadsQuery({ limit: 100 });
  const pageQuery = usePageQuery(leadsQuery, {
    isEmpty: () => false,
    errorFallback: t("qual.error.loadLeadsFailed"),
  });

  const applicants = useMemo(
    () => leadsQuery.data?.leads.map((lead, index) => mapLeadToApplicant(lead, index)) ?? [],
    [leadsQuery.data?.leads],
  );

  const [activeTime, setActiveTime] = useState<Period>("week");
  const [periodFilterOpen, setPeriodFilterOpen] = useState(false);
  const periodFilterRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "All">("All");
  const [channelFilter, setChannelFilter] = useState<Channel | "All">("All");
  const [selectedApplicantId, setSelectedApplicantId] = useState<number | null>(null);
  const [internalNote, setInternalNote] = useState("");
  const [copiedField, setCopiedField] = useState<"phone" | "email" | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [donutHover, setDonutHover] = useState<number | null>(null);
  const [applicantFiltersOpen, setApplicantFiltersOpen] = useState(false);
  const applicantFilterRef = useRef<HTMLDivElement>(null);

  const leadsByChannel = useMemo(() => getQualificationLeadsByChannel(applicants), [applicants]);

  const activeData = useMemo(
    () => getQualificationVolumeSeries(applicants, activeTime),
    [applicants, activeTime],
  );
  const chartLabels = activeData.labels;
  const periodPhrase = t(QUAL_PERIOD_KEYS[activeTime]);

  const onPeriodFilterDocClick = useCallback((e: MouseEvent) => {
    if (!periodFilterRef.current?.contains(e.target as Node)) {
      setPeriodFilterOpen(false);
    }
  }, []);

  useEffect(() => {
    if (!periodFilterOpen) return;
    document.addEventListener("mousedown", onPeriodFilterDocClick);
    return () => document.removeEventListener("mousedown", onPeriodFilterDocClick);
  }, [periodFilterOpen, onPeriodFilterDocClick]);

  const onApplicantFilterDocClick = useCallback((e: MouseEvent) => {
    if (!applicantFilterRef.current?.contains(e.target as Node)) {
      setApplicantFiltersOpen(false);
    }
  }, []);

  useEffect(() => {
    if (!applicantFiltersOpen) return;
    document.addEventListener("mousedown", onApplicantFilterDocClick);
    return () => document.removeEventListener("mousedown", onApplicantFilterDocClick);
  }, [applicantFiltersOpen, onApplicantFilterDocClick]);

  const latestTotals = useMemo(() => {
    const qualified = activeData.qualified.reduce((a, b) => a + b, 0);
    const notQualified = activeData.notQualified.reduce((a, b) => a + b, 0);
    const pending = activeData.pending.reduce((a, b) => a + b, 0);
    return {
      totalAssessed: qualified + notQualified + pending,
      qualified,
      notQualified,
      pending,
    };
  }, [activeData]);

  const statTiles = useMemo(() => {
    const prev = getQualificationPreviousVolume(applicants, activeTime);
    const tA = qualTrendLabel(
      latestTotals.totalAssessed,
      prev.q + prev.nq + prev.p
    );
    const tQ = qualTrendLabel(latestTotals.qualified, prev.q);
    const tN = qualTrendLabel(latestTotals.notQualified, prev.nq);
    const tP = qualTrendLabel(latestTotals.pending, prev.p);
    return [
      {
        label: t("qual.stat.totalAssessed"),
        value: latestTotals.totalAssessed,
        delta: tA.delta,
        trend: tA.trend,
        tone: "dark" as const,
      },
      {
        label: t("qual.stat.qualified"),
        value: latestTotals.qualified,
        delta: tQ.delta,
        trend: tQ.trend,
        tone: "accent" as const,
      },
      {
        label: t("qual.stat.notQualified"),
        value: latestTotals.notQualified,
        delta: tN.delta,
        trend: tN.trend,
        tone: "neutral" as const,
      },
      {
        label: t("qual.stat.pending"),
        value: latestTotals.pending,
        delta: tP.delta,
        trend: tP.trend,
        tone: "neutralLight" as const,
      },
    ];
  }, [latestTotals, activeTime, applicants, t]);

  const chartWidth = 560;
  const chartHeight = 260;
  const chartPadding = { top: 18, right: 20, bottom: 14, left: 8 };
  const allValues = [...activeData.qualified, ...activeData.notQualified];
  const maxY = Math.ceil(Math.max(...allValues, 1) / 50) * 50;
  const minY = 0;
  const yRange = maxY - minY;
  const pointCount = chartLabels.length;
  const xStep = pointCount > 1 ? (chartWidth - chartPadding.left - chartPadding.right) / (pointCount - 1) : 0;

  const toY = (value: number) =>
    chartPadding.top + ((maxY - value) / yRange) * (chartHeight - chartPadding.top - chartPadding.bottom);

  const qualifiedPoints = activeData.qualified.map((value, index) => ({
    x: chartPadding.left + index * xStep,
    y: toY(value),
  }));
  const notQualifiedPoints = activeData.notQualified.map((value, index) => ({
    x: chartPadding.left + index * xStep,
    y: toY(value),
  }));

  const qualifiedLine = buildSmoothLinePath(qualifiedPoints);
  const notQualifiedLine = buildSmoothLinePath(notQualifiedPoints);
  const baselineY = chartHeight - chartPadding.bottom;

  const qLast = qualifiedPoints[qualifiedPoints.length - 1];
  const qFirst = qualifiedPoints[0];
  const nqLast = notQualifiedPoints[notQualifiedPoints.length - 1];
  const nqFirst = notQualifiedPoints[0];

  const qualifiedArea = qLast && qFirst ? `${qualifiedLine} L ${qLast.x},${baselineY} L ${qFirst.x},${baselineY} Z` : "";
  const notQualifiedArea = nqLast && nqFirst ? `${notQualifiedLine} L ${nqLast.x},${baselineY} L ${nqFirst.x},${baselineY} Z` : "";
  const yTicks = [0, 1, 2, 3, 4].map((n) => Math.round((maxY / 4) * n));

  const donutData = [
    { label: t("qual.stat.qualified"), value: latestTotals.qualified, color: BRAND_GREEN },
    { label: t("qual.stat.notQualified"), value: latestTotals.notQualified, color: NOT_QUALIFIED_RED },
    { label: t("qual.stat.pending"), value: latestTotals.pending, color: PENDING_GRAY },
  ];
  const donutTotal = donutData.reduce((sum, segment) => sum + segment.value, 0);
  const qualifiedPct = donutTotal ? Math.round((latestTotals.qualified / donutTotal) * 100) : 0;
  const donutCenter = 110;
  const donutInnerRadius = 48;
  const donutOuterRadius = 78;

  let runningAngle = -Math.PI / 2;
  const donutSegments = donutData.map((segment, index) => {
    const portion = donutTotal ? segment.value / donutTotal : 0;
    const span = portion * Math.PI * 2;
    const start = runningAngle;
    const end = start + span;
    const mid = (start + end) / 2;
    const offset = donutHover === index ? 6 : 0;
    const tx = Math.cos(mid) * offset;
    const ty = Math.sin(mid) * offset;
    runningAngle = end;
    return { ...segment, index, portion, path: ringSegmentPath(donutCenter, donutCenter, donutInnerRadius, donutOuterRadius, start, end), tx, ty };
  });

  const filteredApplicants = applicants.filter((applicant) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      applicant.name.toLowerCase().includes(q) ||
      applicant.phone.replace(/\s/g, "").includes(q.replace(/\s/g, "")) ||
      applicant.location.toLowerCase().includes(q) ||
      applicant.conversationRef.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "All" || applicant.status === statusFilter;
    const matchesChannel = channelFilter === "All" || applicant.channel === channelFilter;
    return matchesSearch && matchesStatus && matchesChannel;
  });

  const exportCsv = () => {
    const header = [
      t("qual.csv.name"),
      t("qual.csv.phone"),
      t("qual.csv.location"),
      t("qual.csv.channel"),
      t("qual.csv.status"),
      t("qual.csv.conversation"),
      t("qual.csv.time"),
    ];
    const rows = filteredApplicants.map((a) => [
      a.name,
      a.phone,
      a.location,
      a.channel,
      a.status,
      a.conversationRef,
      a.timeAgo,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "qualifications-overview.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedApplicant = applicants.find((applicant) => applicant.id === selectedApplicantId) ?? null;
  const selectedScore = selectedApplicant ? scorePercent(selectedApplicant.criteriaRows) : null;
  const flowAnswersQuery = useLeadFlowAnswersQuery(selectedApplicant?.leadId);
  const flowAnswers = useMemo(
    () => mapFlowAnswerRows(flowAnswersQuery.data?.answers ?? []),
    [flowAnswersQuery.data?.answers],
  );

  const handleCopy = async (value: string, field: "phone" | "email") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1200);
    } catch {
      setCopiedField(null);
    }
  };

  const openApplicantDetails = (applicantId: number) => {
    setSelectedApplicantId(applicantId);
    setCopiedField(null);
    setInternalNote("");
  };

  const closePanel = () => {
    setSelectedApplicantId(null);
    setCopiedField(null);
    setInternalNote("");
  };

  /** Donut arc for score in profile (stroke-based). */
  const scoreCirc = selectedScore
    ? (() => {
        const r = 52;
        const c = 2 * Math.PI * r;
        const dash = (selectedScore.pct / 100) * c;
        return { r, c, dash };
      })()
    : null;

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t("qual.title")}</h1>
        <div className={styles.headerActions}>
          <div className={styles.filterWrap} ref={periodFilterRef}>
            <button
              type="button"
              className={styles.filterBtn}
              aria-expanded={periodFilterOpen}
              aria-haspopup="listbox"
              id="qualifications-time-filter"
              onClick={() => setPeriodFilterOpen((v) => !v)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              {periodPhrase}
              <FilterChevron open={periodFilterOpen} />
            </button>
            {periodFilterOpen ? (
              <div className={styles.filterMenu} role="listbox" aria-labelledby="qualifications-time-filter">
                {QUAL_PERIOD_ORDER.map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={activeTime === key}
                    className={`${styles.filterOption} ${activeTime === key ? styles.filterOptionActive : ""}`}
                    onClick={() => {
                      setActiveTime(key);
                      setPeriodFilterOpen(false);
                    }}
                  >
                    {t(QUAL_PERIOD_KEYS[key])}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" className={styles.headerExport} onClick={exportCsv}>
            <DownloadIcon size={16} color="#1a1a1a" />
            {t("qual.export")}
          </button>
        </div>
      </header>

      <QueryBoundary
        isLoading={pageQuery.isLoading}
        isError={pageQuery.isError}
        errorMessage={pageQuery.errorMessage}
        isEmpty={pageQuery.isEmpty}
        skeletonRows={10}
        skeletonShowHeader
      >
      <section className={styles.mainSplit}>
        <div className={styles.leftPane}>
          <section className={styles.statsRow}>
            {statTiles.map((tile) => (
              <article
                key={tile.label}
                className={`${styles.statsTile} ${
                  tile.tone === "dark"
                    ? styles.statsDark
                    : tile.tone === "accent"
                      ? styles.statsAccent
                      : tile.tone === "neutralLight"
                        ? styles.statsNeutralLight
                        : styles.statsNeutral
                }`}
              >
                <p className={styles.statsValue}>{tile.value}</p>
                <p className={styles.statsLabel}>{tile.label}</p>
                <span
                  className={`${styles.deltaBadge} ${tile.trend === "up" ? styles.deltaUp : styles.deltaDown} ${
                    tile.tone === "dark" ? styles.deltaOnDark : tile.tone === "accent" ? styles.deltaOnAccent : ""
                  }`}
                >
                  {tile.delta}
                </span>
              </article>
            ))}
          </section>

          <article className={styles.areaCard}>
            <header className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t("qual.volumeTitle")}</h2>
              <p className={styles.cardSubtitle}>{t("qual.volumeSubtitle")}</p>
            </header>

            <div className={styles.areaLegend}>
              <div className={styles.legendItem}>
                <span className={styles.legendDot} style={{ background: BRAND_GREEN }} />
                {t("qual.stat.qualified")}
              </div>
              <div className={styles.legendItem}>
                <span className={styles.legendDot} style={{ background: NOT_QUALIFIED_RED }} />
                {t("qual.stat.notQualified")}
              </div>
            </div>

            <div
              className={styles.areaChartWrap}
              onMouseMove={(event) => {
                const target = event.currentTarget.getBoundingClientRect();
                const relativeX = event.clientX - target.left;
                const ratio = Math.max(0, Math.min(1, relativeX / target.width));
                const nearest = Math.round(ratio * (pointCount - 1));
                setHoverIndex(nearest);
              }}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <div className={styles.yAxis}>
                {[...yTicks].reverse().map((tick) => (
                  <span key={tick}>{tick}</span>
                ))}
              </div>

              <div className={styles.svgPanel}>
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className={styles.areaSvg}
                  role="img"
                  aria-label="Qualification volume chart"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <linearGradient id="qualifiedFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={BRAND_GREEN} stopOpacity="0.35" />
                      <stop offset="100%" stopColor={BRAND_GREEN} stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="notQualifiedFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={NOT_QUALIFIED_RED} stopOpacity="0.22" />
                      <stop offset="100%" stopColor={NOT_QUALIFIED_RED} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[...yTicks].map((tick) => {
                    const y = toY(tick);
                    return (
                      <line
                        key={tick}
                        x1={chartPadding.left}
                        x2={chartWidth - chartPadding.right}
                        y1={y}
                        y2={y}
                        className={styles.gridLine}
                      />
                    );
                  })}

                  <path d={notQualifiedArea} fill="url(#notQualifiedFill)" />
                  <path d={qualifiedArea} fill="url(#qualifiedFill)" />
                  <path d={notQualifiedLine} stroke={NOT_QUALIFIED_RED} fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
                  <path d={qualifiedLine} stroke={BRAND_GREEN} fill="none" strokeWidth="3.25" strokeLinejoin="round" strokeLinecap="round" />

                  {hoverIndex !== null && qualifiedPoints[hoverIndex] && (
                    <line
                      x1={qualifiedPoints[hoverIndex].x}
                      x2={qualifiedPoints[hoverIndex].x}
                      y1={chartPadding.top}
                      y2={baselineY}
                      className={styles.crosshair}
                    />
                  )}
                </svg>

                {hoverIndex !== null && qualifiedPoints[hoverIndex] && (
                  <div
                    className={styles.chartTooltip}
                    style={{
                      left: `${(qualifiedPoints[hoverIndex].x / chartWidth) * 100}%`,
                    }}
                  >
                    <strong>{chartLabels[hoverIndex]}</strong>
                    <span>{t("qual.tooltipQualified", { count: activeData.qualified[hoverIndex] ?? 0 })}</span>
                    <span>{t("qual.tooltipNotQualified", { count: activeData.notQualified[hoverIndex] ?? 0 })}</span>
                  </div>
                )}
              </div>
            </div>

            <div className={styles.xAxis}>
              {chartLabels.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          </article>

          <div className={styles.bottomWidgets}>
            <article className={styles.donutCard}>
              <header className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t("qual.splitTitle")}</h2>
                <p className={styles.cardSubtitle}>{t("qual.splitSubtitle")}</p>
              </header>

              <div className={styles.donutContentRow}>
                <div className={styles.donutWrap}>
                  <svg viewBox="0 0 220 220" className={styles.donutSvg} role="img" aria-label="Qualification split donut chart">
                    {donutSegments.map((segment) => (
                      <g
                        key={segment.label}
                        transform={`translate(${segment.tx}, ${segment.ty})`}
                        onMouseEnter={() => setDonutHover(segment.index)}
                        onMouseLeave={() => setDonutHover(null)}
                        className={styles.donutSegment}
                      >
                        <path d={segment.path} fill={segment.color} />
                      </g>
                    ))}
                  </svg>
                  <div className={styles.donutCenterLabel}>
                    <strong>{qualifiedPct}%</strong>
                    <span>Qualified</span>
                  </div>

                  {donutHover !== null && donutData[donutHover] && (
                    <div className={styles.donutTooltip}>
                      <strong>{donutData[donutHover].label}</strong>
                      <span>{donutData[donutHover].value} leads</span>
                      <span>{Math.round((donutData[donutHover].value / donutTotal) * 100)}%</span>
                    </div>
                  )}
                </div>

                <div className={styles.donutLegendColumn}>
                  {donutData.map((item) => {
                    const sharePct = donutTotal ? Math.round((item.value / donutTotal) * 100) : 0;
                    return (
                      <div key={item.label} className={styles.donutLegendItem}>
                        <span className={styles.legendDot} style={{ background: item.color }} />
                        <div className={styles.donutLegendMain}>
                          <span className={styles.legendLabel}>{item.label}</span>
                          <span className={styles.legendPct}>{sharePct}%</span>
                        </div>
                        <span className={styles.legendCount}>{item.value}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={styles.donutLegendRow}>
                {donutData.map((item) => {
                  const sharePct = donutTotal ? Math.round((item.value / donutTotal) * 100) : 0;
                  return (
                    <div key={`${item.label}-mobile`} className={styles.donutLegendItem}>
                      <span className={styles.legendDot} style={{ background: item.color }} />
                      <div className={styles.donutLegendMain}>
                        <span className={styles.legendLabel}>{item.label}</span>
                        <span className={styles.legendPct}>{sharePct}%</span>
                      </div>
                      <span className={styles.legendCount}>{item.value}</span>
                    </div>
                  );
                })}
              </div>
            </article>

            <article className={styles.channelCard}>
              <header className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t("qual.channelTitle")}</h2>
                <p className={styles.cardSubtitle}>{t("qual.channelSubtitle")}</p>
              </header>
              <ul className={styles.channelList}>
                {leadsByChannel.map((row) => (
                  <li key={row.channel} className={styles.channelRow}>
                    <div className={styles.channelRowTop}>
                      <span className={styles.channelName}>{row.channel}</span>
                      <span className={styles.channelStats}>
                        {row.count}
                        <span className={styles.channelPct}>{row.pct}%</span>
                      </span>
                    </div>
                    <div className={styles.channelTrack}>
                      <div
                        className={styles.channelFill}
                        style={{
                          width: `${row.pct}%`,
                          background: CHANNEL_BAR[row.channel],
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>

        <div className={styles.rightPane}>
          <section className={styles.listCard}>
            <div className={styles.listCardStatic}>
              <header className={styles.applicantHeader}>
                <h2 className={styles.cardTitle}>{t("qual.applicantsTitle")}</h2>
                <p className={styles.cardSubtitle}>{t("qual.applicantsSubtitle")}</p>
              </header>

              <div className={styles.applicantToolbar} ref={applicantFilterRef}>
                <button
                  type="button"
                  className={styles.toolbarIconBtn}
                  onClick={exportCsv}
                  aria-label="Download list"
                >
                  <DownloadIcon size={20} color="currentColor" />
                </button>
                <div className={styles.applicantFilterAnchor}>
                  <button
                    type="button"
                    className={`${styles.toolbarIconBtn} ${applicantFiltersOpen ? styles.toolbarIconBtnActive : ""}`}
                    onClick={() => setApplicantFiltersOpen((v) => !v)}
                    aria-expanded={applicantFiltersOpen}
                    aria-haspopup="true"
                    aria-controls={applicantFiltersOpen ? "applicant-filters-panel" : undefined}
                    aria-label="Filter applicants"
                  >
                    <FilterIcon size={20} color="currentColor" />
                  </button>
                  {applicantFiltersOpen ? (
                    <div id="applicant-filters-panel" className={styles.applicantFilterPopover} role="group" aria-label="Applicant filters">
                      <label className={styles.applicantFilterField}>
                        <span className={styles.applicantFilterLabel}>{t("qual.filterStatus")}</span>
                        <select
                          value={statusFilter}
                          onChange={(event) => setStatusFilter(event.target.value as Status | "All")}
                          className={styles.applicantFilterSelect}
                          aria-label="Filter by status"
                        >
                          {STATUS_OPTIONS.map((option) => (
                            <option value={option} key={option}>
                              {option === "All" ? t("qual.allStatuses") : option}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={styles.applicantFilterField}>
                        <span className={styles.applicantFilterLabel}>{t("qual.filterChannel")}</span>
                        <select
                          value={channelFilter}
                          onChange={(event) => setChannelFilter(event.target.value as Channel | "All")}
                          className={styles.applicantFilterSelect}
                          aria-label="Filter by channel"
                        >
                          {CHANNEL_OPTIONS.map((option) => (
                            <option value={option} key={option}>
                              {option === "All" ? t("qual.allChannels") : option}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ) : null}
                </div>
                <div className={styles.applicantSearchWrap}>
                  <SearchIcon size={18} color="var(--text-tertiary)" />
                  <input
                    type="search"
                    value={searchQuery}
                    placeholder={t("qual.searchPlaceholder")}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className={styles.applicantSearchInput}
                    aria-label="Search applicants"
                  />
                </div>
              </div>
            </div>

            <div
              className={styles.applicantScrollArea}
              role="region"
              aria-label="Applicant list—scroll for more"
            >
              <div className={styles.applicantList}>
              {filteredApplicants.map((applicant) => (
                <div
                  key={applicant.id}
                  className={`${styles.applicantRowWrap} ${selectedApplicantId === applicant.id ? styles.applicantRowWrapSelected : ""}`}
                >
                  <button
                    type="button"
                    className={styles.applicantRow}
                    onClick={() => openApplicantDetails(applicant.id)}
                    aria-expanded={selectedApplicantId === applicant.id}
                  >
                    <div className={styles.avatar}>{getInitials(applicant.name)}</div>
                    <div className={styles.applicantMain}>
                      <p className={styles.applicantName}>{applicant.name}</p>
                      <p className={styles.applicantMeta}>{applicant.location}</p>
                    </div>
                    <div className={styles.applicantRight}>
                      <span className={styles.timeAgo}>{applicant.timeAgo}</span>
                      <span
                        className={`${styles.statusBadge} ${
                          applicant.status === "Qualified"
                            ? styles.badgeQualified
                            : applicant.status === "Not Qualified"
                              ? styles.badgeNotQualified
                              : styles.badgePending
                        }`}
                      >
                        {applicant.status}
                      </span>
                    </div>
                  </button>
                </div>
              ))}

              {filteredApplicants.length === 0 && (
                <div className={styles.emptyState}>{t("qual.noMatches")}</div>
              )}
              </div>
            </div>
          </section>
        </div>
      </section>
      </QueryBoundary>

      {selectedApplicant && selectedScore && scoreCirc && (
        <div className={styles.panelLayer} role="presentation">
          <button type="button" className={styles.panelBackdrop} onClick={closePanel} aria-label="Close panel" />
          <aside className={styles.detailPanel} aria-label="Applicant details">
            <header className={styles.panelTop}>
              <div className={styles.panelIdentity}>
                <div className={styles.panelAvatar}>{getInitials(selectedApplicant.name)}</div>
                <div>
                  <h2 className={styles.panelName}>{selectedApplicant.name}</h2>
                  <button
                    type="button"
                    className={styles.panelPhone}
                    onClick={() => handleCopy(selectedApplicant.phone, "phone")}
                  >
                    {selectedApplicant.phone}
                    {copiedField === "phone" ? <span className={styles.copiedHint}>Copied</span> : null}
                  </button>
                </div>
              </div>
              <div className={styles.panelTopActions}>
                <span className={styles.convBadge} style={convBadgeStyle(selectedApplicant.channel)}>
                  {channelShort(selectedApplicant.channel)} {selectedApplicant.conversationRef}
                </span>
                <button type="button" className={styles.panelClose} onClick={closePanel} aria-label="Close">
                  ✕
                </button>
              </div>
            </header>

            <section className={styles.panelSection}>
              <h3 className={styles.panelSectionTitle}>Criteria assessment</h3>
              <p className={styles.panelSectionHint}>Rules applied by the Vitas qualification flow</p>
              <ul className={styles.criteriaList}>
                {selectedApplicant.criteriaRows.map((row) => (
                  <li key={row.rule} className={styles.criteriaRow}>
                    <span className={styles.criteriaCheck} data-pass={row.pass}>
                      {row.pass ? "✓" : "✕"}
                    </span>
                    <div className={styles.criteriaRule}>{row.rule}</div>
                    <div className={`${styles.criteriaValue} ${row.pass ? styles.valuePass : styles.valueFail}`}>{row.value}</div>
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.panelSection}>
              <div className={styles.scoreRow}>
                <div>
                  <h3 className={styles.panelSectionTitle}>Overall score</h3>
                  <p className={styles.scoreSub}>
                    {selectedScore.passed} of {selectedScore.total} criteria passed
                  </p>
                </div>
                <div className={styles.scoreRingWrap}>
                  <svg viewBox="0 0 120 120" className={styles.scoreRingSvg}>
                    <circle cx="60" cy="60" r={scoreCirc.r} fill="none" stroke="#eceee8" strokeWidth="10" />
                    <circle
                      cx="60"
                      cy="60"
                      r={scoreCirc.r}
                      fill="none"
                      stroke={BRAND_GREEN}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${scoreCirc.dash} ${scoreCirc.c}`}
                      transform="rotate(-90 60 60)"
                    />
                  </svg>
                  <div className={styles.scoreRingLabel}>
                    <strong>{selectedScore.pct}%</strong>
                  </div>
                </div>
              </div>
            </section>

            <section className={styles.panelSection}>
              <h3 className={styles.panelSectionTitle}>Loan details</h3>
              <dl className={styles.loanDl}>
                <div>
                  <dt>Loan type</dt>
                  <dd>{selectedApplicant.loanType}</dd>
                </div>
                <div>
                  <dt>Amount requested</dt>
                  <dd>{selectedApplicant.amountIQD}</dd>
                </div>
                <div>
                  <dt>Preferred branch</dt>
                  <dd>{selectedApplicant.branch}</dd>
                </div>
              </dl>
            </section>

            <section className={styles.flowAnswersSection}>
              <h3 className={styles.panelSectionTitle}>Answers from Automated Flows</h3>
              {flowAnswers.length === 0 ? (
                <p className={styles.flowAnswersEmpty}>
                  No automated flow answers collected yet for this applicant.
                </p>
              ) : (
                <table className={styles.flowAnswersTable}>
                  <thead>
                    <tr>
                      <th>Question</th>
                      <th>Answer</th>
                      <th>Flow</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flowAnswers.map((record, i) => (
                      <tr key={i}>
                        <td>{record.questionText}</td>
                        <td>
                          {typeof record.answer === "boolean" ? (
                            <span
                              className={
                                record.answer ? styles.flowAnswerYes : styles.flowAnswerNo
                              }
                            >
                              {record.answer ? "Yes" : "No"}
                            </span>
                          ) : (
                            String(record.answer ?? "—")
                          )}
                        </td>
                        <td>{record.flowName}</td>
                        <td>{new Date(record.answeredAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <div className={styles.panelActions}>
              <button type="button" className={styles.btnApprove}>
                ✓ Approve
              </button>
              <button type="button" className={styles.btnSecondary}>
                Send to officer →
              </button>
              <button type="button" className={styles.btnReject}>
                ✕ Reject
              </button>
            </div>

            <label className={styles.noteLabel}>
              <span>Add internal note</span>
              <textarea
                className={styles.noteInput}
                rows={3}
                placeholder="Visible to your team only..."
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
            </label>

            <button
              type="button"
              className={styles.panelEmailBtn}
              onClick={() => handleCopy(selectedApplicant.email, "email")}
            >
              Copy applicant email
              {copiedField === "email" ? <span className={styles.copiedHint}>Copied</span> : null}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
