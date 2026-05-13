"use client";

import React, { useMemo, useState } from "react";
import styles from "./page.module.css";
import { DownloadIcon, SearchIcon } from "../components/icons";

type Status = "Qualified" | "Not Qualified" | "Pending";
type Channel = "WhatsApp" | "Facebook" | "Instagram" | "Website" | "App";
type Period = "day" | "week" | "month";

type CriterionRow = {
  rule: string;
  pass: boolean;
  value: string;
};

type Applicant = {
  id: number;
  name: string;
  phone: string;
  email: string;
  location: string;
  branch: string;
  channel: Channel;
  status: Status;
  timeAgo: string;
  conversationRef: string;
  loanType: string;
  amountIQD: string;
  criteriaRows: CriterionRow[];
  criteria: {
    employmentStatus: { pass: boolean; value: string };
    monthlyIncome: { pass: boolean; value: string };
    age: { pass: boolean; value: string };
    residency: { pass: boolean; value: string };
  };
};

const BRAND_GREEN = "#c2cd23";
const NOT_QUALIFIED_RED = "#e05252";
const PENDING_GRAY = "#9ca3af";
const CHANNEL_BAR = {
  WhatsApp: "#25d366",
  Facebook: "#1877f2",
  Instagram: "#a855f7",
} as const;

const PERIOD_SERIES: Record<
  Period,
  { labels: string[]; qualified: number[]; notQualified: number[]; pending: number[] }
> = {
  day: {
    labels: ["6am", "10am", "2pm", "6pm"],
    qualified: [28, 34, 41, 38],
    notQualified: [14, 16, 18, 17],
    pending: [5, 6, 5, 7],
  },
  week: {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    qualified: [138, 152, 164, 178, 188, 195, 202],
    notQualified: [105, 108, 112, 116, 118, 119, 121],
    pending: [22, 23, 24, 24, 25, 25, 25],
  },
  month: {
    labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
    qualified: [410, 455, 498, 530],
    notQualified: [268, 301, 322, 350],
    pending: [102, 95, 84, 89],
  },
};

/** Static channel distribution aligned with overview totals (demo data). */
const LEADS_BY_CHANNEL = [
  { channel: "WhatsApp" as const, count: 162, pct: 47 },
  { channel: "Facebook" as const, count: 114, pct: 33 },
  { channel: "Instagram" as const, count: 72, pct: 21 },
];

function criteriaRowsFrom(base: Applicant["criteria"]): CriterionRow[] {
  return [
    { rule: "Age 25–55", pass: base.age.pass, value: base.age.value },
    { rule: "Monthly income ≥ 500k IQD", pass: base.monthlyIncome.pass, value: base.monthlyIncome.value },
    { rule: "Stable employment", pass: base.employmentStatus.pass, value: base.employmentStatus.value },
    { rule: "Residency ≥ 1 year", pass: base.residency.pass, value: base.residency.value },
  ];
}

function makeApplicant(partial: Omit<Applicant, "criteriaRows">): Applicant {
  return {
    ...partial,
    criteriaRows: criteriaRowsFrom(partial.criteria),
  };
}

const APPLICANTS: Applicant[] = [
  makeApplicant({
    id: 1,
    name: "Ahmed Hassan",
    phone: "+964 770 123 4411",
    email: "ahmed.hassan@email.com",
    location: "Baghdad",
    branch: "Baghdad Central",
    channel: "WhatsApp",
    status: "Qualified",
    timeAgo: "44m ago",
    conversationRef: "VT-771522",
    loanType: "Personal loan",
    amountIQD: "5,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Salaried (private sector)" },
      monthlyIncome: { pass: true, value: "750,000 IQD / mo" },
      age: { pass: true, value: "34" },
      residency: { pass: true, value: "Baghdad, 8 yrs" },
    },
  }),
  makeApplicant({
    id: 2,
    name: "Fatima Noor",
    phone: "+964 771 555 4418",
    email: "fatima.noor@email.com",
    location: "Erbil",
    branch: "Erbil Main",
    channel: "Facebook",
    status: "Qualified",
    timeAgo: "1h ago",
    conversationRef: "VT-771601",
    loanType: "Small business",
    amountIQD: "12,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Self-employed" },
      monthlyIncome: { pass: true, value: "920,000 IQD / mo" },
      age: { pass: true, value: "29" },
      residency: { pass: true, value: "Erbil, 5 yrs" },
    },
  }),
  makeApplicant({
    id: 3,
    name: "Nadia Ahmed",
    phone: "+964 772 660 7712",
    email: "nadia.ahmed@email.com",
    location: "Basra",
    branch: "Basra South",
    channel: "WhatsApp",
    status: "Qualified",
    timeAgo: "2h ago",
    conversationRef: "VT-771598",
    loanType: "Vehicle",
    amountIQD: "18,500,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Public sector" },
      monthlyIncome: { pass: true, value: "1,100,000 IQD / mo" },
      age: { pass: true, value: "38" },
      residency: { pass: true, value: "Basra, 10 yrs" },
    },
  }),
  makeApplicant({
    id: 4,
    name: "Zainab Youssef",
    phone: "+964 773 902 1190",
    email: "zainab.youssef@email.com",
    location: "Baghdad",
    branch: "Baghdad Central",
    channel: "Instagram",
    status: "Qualified",
    timeAgo: "5h ago",
    conversationRef: "VT-771540",
    loanType: "Personal loan",
    amountIQD: "3,500,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Freelancer" },
      monthlyIncome: { pass: true, value: "610,000 IQD / mo" },
      age: { pass: true, value: "31" },
      residency: { pass: true, value: "Baghdad, 6 yrs" },
    },
  }),
  makeApplicant({
    id: 5,
    name: "Omar Ibrahim",
    phone: "+964 774 201 0032",
    email: "omar.ibrahim@email.com",
    location: "Sulaymaniyah",
    branch: "Sulaymaniyah",
    channel: "Instagram",
    status: "Not Qualified",
    timeAgo: "6h ago",
    conversationRef: "VT-771489",
    loanType: "Personal loan",
    amountIQD: "8,000,000 IQD",
    criteria: {
      employmentStatus: { pass: false, value: "Unemployed" },
      monthlyIncome: { pass: false, value: "220,000 IQD / mo" },
      age: { pass: true, value: "30" },
      residency: { pass: true, value: "Sulaymaniyah, 4 yrs" },
    },
  }),
  makeApplicant({
    id: 6,
    name: "Ali Karim",
    phone: "+964 750 911 1190",
    email: "ali.karim@email.com",
    location: "Mosul",
    branch: "Mosul",
    channel: "Facebook",
    status: "Not Qualified",
    timeAgo: "8h ago",
    conversationRef: "VT-771455",
    loanType: "Home improvement",
    amountIQD: "25,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Daily wage" },
      monthlyIncome: { pass: false, value: "380,000 IQD / mo" },
      age: { pass: true, value: "42" },
      residency: { pass: true, value: "Mosul, 7 yrs" },
    },
  }),
  makeApplicant({
    id: 7,
    name: "Mohammed Saleh",
    phone: "+964 751 000 1187",
    email: "m.saleh@email.com",
    location: "Kirkuk",
    branch: "Kirkuk",
    channel: "WhatsApp",
    status: "Not Qualified",
    timeAgo: "1d ago",
    conversationRef: "VT-771412",
    loanType: "Personal loan",
    amountIQD: "6,500,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Private sector" },
      monthlyIncome: { pass: false, value: "410,000 IQD / mo" },
      age: { pass: true, value: "25" },
      residency: { pass: false, value: "Kirkuk, 9 mo" },
    },
  }),
  makeApplicant({
    id: 8,
    name: "Layla Mahdi",
    phone: "+964 752 888 3319",
    email: "layla.mahdi@email.com",
    location: "Najaf",
    branch: "Najaf",
    channel: "Website",
    status: "Pending",
    timeAgo: "1d ago",
    conversationRef: "VT-771388",
    loanType: "Education",
    amountIQD: "4,200,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Private sector" },
      monthlyIncome: { pass: false, value: "450,000 IQD / mo" },
      age: { pass: true, value: "23" },
      residency: { pass: true, value: "Najaf, 2 yrs" },
    },
  }),
  makeApplicant({
    id: 9,
    name: "Hassan Ali",
    phone: "+964 753 441 9990",
    email: "hassan.ali@email.com",
    location: "Erbil",
    branch: "Erbil",
    channel: "Facebook",
    status: "Qualified",
    timeAgo: "2d ago",
    conversationRef: "VT-771301",
    loanType: "Personal loan",
    amountIQD: "7,250,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Public sector" },
      monthlyIncome: { pass: true, value: "1,050,000 IQD / mo" },
      age: { pass: true, value: "36" },
      residency: { pass: true, value: "Erbil, 11 yrs" },
    },
  }),
  makeApplicant({
    id: 10,
    name: "Sara Khaliq",
    phone: "+964 754 775 1201",
    email: "sara.khaliq@email.com",
    location: "Baghdad",
    branch: "Baghdad",
    channel: "WhatsApp",
    status: "Qualified",
    timeAgo: "3d ago",
    conversationRef: "VT-771244",
    loanType: "Small business",
    amountIQD: "15,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Self-employed" },
      monthlyIncome: { pass: true, value: "680,000 IQD / mo" },
      age: { pass: true, value: "28" },
      residency: { pass: true, value: "Baghdad, 4 yrs" },
    },
  }),
  makeApplicant({
    id: 11,
    name: "Muna Saeed",
    phone: "+964 755 120 3311",
    email: "muna.saeed@email.com",
    location: "Basra",
    branch: "Basra",
    channel: "Instagram",
    status: "Not Qualified",
    timeAgo: "4d ago",
    conversationRef: "VT-771198",
    loanType: "Personal loan",
    amountIQD: "4,800,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Part-time" },
      monthlyIncome: { pass: false, value: "360,000 IQD / mo" },
      age: { pass: true, value: "27" },
      residency: { pass: true, value: "Basra, 3 yrs" },
    },
  }),
];

const STATUS_OPTIONS: Array<Status | "All"> = ["All", "Qualified", "Not Qualified", "Pending"];
const CHANNEL_OPTIONS: Array<Channel | "All"> = ["All", "WhatsApp", "Facebook", "Instagram", "Website", "App"];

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
  const [activeTime, setActiveTime] = useState<Period>("week");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "All">("All");
  const [channelFilter, setChannelFilter] = useState<Channel | "All">("All");
  const [selectedApplicantId, setSelectedApplicantId] = useState<number | null>(null);
  const [internalNote, setInternalNote] = useState("");
  const [copiedField, setCopiedField] = useState<"phone" | "email" | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [donutHover, setDonutHover] = useState<number | null>(null);

  const activeData = PERIOD_SERIES[activeTime];
  const chartLabels = activeData.labels;

  const latestTotals = useMemo(() => {
    const last = activeData.qualified.length - 1;
    const qualified = activeData.qualified[last] ?? 0;
    const notQualified = activeData.notQualified[last] ?? 0;
    const pending = activeData.pending[last] ?? 0;
    const totalAssessed = qualified + notQualified + pending;
    return {
      totalAssessed,
      qualified,
      notQualified,
      pending,
    };
  }, [activeData]);

  const statTiles = [
    { label: "Total Assessed", value: latestTotals.totalAssessed, delta: "+12% vs last period", trend: "up" as const, tone: "dark" as const },
    { label: "Qualified", value: latestTotals.qualified, delta: "+9% vs last period", trend: "up" as const, tone: "accent" as const },
    { label: "Not Qualified", value: latestTotals.notQualified, delta: "-4% vs last period", trend: "down" as const, tone: "neutral" as const },
    { label: "Pending", value: latestTotals.pending, delta: "+2% vs last period", trend: "up" as const, tone: "neutralLight" as const },
  ];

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
    { label: "Qualified", value: latestTotals.qualified, color: BRAND_GREEN },
    { label: "Not Qualified", value: latestTotals.notQualified, color: NOT_QUALIFIED_RED },
    { label: "Pending", value: latestTotals.pending, color: PENDING_GRAY },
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

  const filteredApplicants = APPLICANTS.filter((applicant) => {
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
    const header = ["Name", "Phone", "Location", "Channel", "Status", "Conversation", "Time"];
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

  const selectedApplicant = APPLICANTS.find((applicant) => applicant.id === selectedApplicantId) ?? null;
  const selectedScore = selectedApplicant ? scorePercent(selectedApplicant.criteriaRows) : null;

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
        <h1 className={styles.pageTitle}>Loan qualification assessment overview</h1>
        <button type="button" className={styles.headerExport} onClick={exportCsv}>
          <DownloadIcon size={16} color="#1a1a1a" />
          Export
        </button>
      </header>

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
              <h2 className={styles.cardTitle}>Qualification volume</h2>
              <p className={styles.cardSubtitle}>Trend of qualified vs not qualified assessments</p>
            </header>

            <div className={styles.areaLegend}>
              <div className={styles.legendItem}>
                <span className={styles.legendDot} style={{ background: BRAND_GREEN }} />
                Qualified
              </div>
              <div className={styles.legendItem}>
                <span className={styles.legendDot} style={{ background: NOT_QUALIFIED_RED }} />
                Not Qualified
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
                  <path d={notQualifiedLine} stroke={NOT_QUALIFIED_RED} fill="none" strokeWidth="2" />
                  <path d={qualifiedLine} stroke={BRAND_GREEN} fill="none" strokeWidth="2.5" />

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
                    <span>Qualified: {activeData.qualified[hoverIndex] ?? 0}</span>
                    <span>Not qualified: {activeData.notQualified[hoverIndex] ?? 0}</span>
                  </div>
                )}
              </div>
            </div>

            <div className={styles.xAxis}>
              {chartLabels.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>

            <div className={styles.timeToggle} role="tablist" aria-label="Time period selector">
              {(
                [
                  { id: "day" as const, label: "This Day" },
                  { id: "week" as const, label: "This Week" },
                  { id: "month" as const, label: "This Month" },
                ] as const
              ).map((period) => (
                <button
                  key={period.id}
                  type="button"
                  className={`${styles.toggleOption} ${activeTime === period.id ? styles.toggleActive : ""}`}
                  onClick={() => setActiveTime(period.id)}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </article>

          <div className={styles.bottomWidgets}>
            <article className={styles.donutCard}>
              <header className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Qualification split</h2>
                <p className={styles.cardSubtitle}>Share of outcomes in this period</p>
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
                  {donutData.map((item) => (
                    <div key={item.label} className={styles.donutLegendItem}>
                      <span className={styles.legendDot} style={{ background: item.color }} />
                      <span className={styles.legendLabel}>{item.label}</span>
                      <span className={styles.legendCount}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.donutLegendRow}>
                {donutData.map((item) => (
                  <div key={`${item.label}-mobile`} className={styles.donutLegendItem}>
                    <span className={styles.legendDot} style={{ background: item.color }} />
                    <span className={styles.legendLabel}>{item.label}</span>
                    <span className={styles.legendCount}>{item.value}</span>
                  </div>
                ))}
              </div>
            </article>

            <article className={styles.channelCard}>
              <header className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Leads by channel</h2>
                <p className={styles.cardSubtitle}>Where conversations started</p>
              </header>
              <ul className={styles.channelList}>
                {LEADS_BY_CHANNEL.map((row) => (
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
                <div>
                  <h2 className={styles.cardTitle}>Applicants</h2>
                  <p className={styles.cardSubtitle}>Latest assessments</p>
                </div>
                <button type="button" className={styles.headerIconButton} onClick={exportCsv} aria-label="Download list">
                  <DownloadIcon size={16} />
                </button>
              </header>

              <div className={styles.filterBar}>
                <div className={styles.searchInput}>
                  <SearchIcon size={16} />
                  <input
                    type="search"
                    value={searchQuery}
                    placeholder="Search by name or phone..."
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>
                <div className={styles.filterSelects}>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as Status | "All")}
                    className={styles.filterSelect}
                    aria-label="Filter by status"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option value={option} key={option}>
                        {option === "All" ? "All statuses" : option}
                      </option>
                    ))}
                  </select>

                  <select
                    value={channelFilter}
                    onChange={(event) => setChannelFilter(event.target.value as Channel | "All")}
                    className={styles.filterSelect}
                    aria-label="Filter by channel"
                  >
                    {CHANNEL_OPTIONS.map((option) => (
                      <option value={option} key={option}>
                        {option === "All" ? "All channels" : option}
                      </option>
                    ))}
                  </select>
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
                      <p className={styles.applicantSource}>
                        <span
                          className={styles.channelDot}
                          style={{
                            background:
                              applicant.channel === "WhatsApp"
                                ? "var(--channel-whatsapp)"
                                : applicant.channel === "Facebook"
                                  ? "var(--channel-facebook)"
                                  : applicant.channel === "Instagram"
                                    ? "var(--channel-instagram)"
                                    : applicant.channel === "Website"
                                      ? "var(--channel-website)"
                                      : "#888",
                          }}
                        />
                        {applicant.channel}
                      </p>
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
                <div className={styles.emptyState}>No applicants match your current filters.</div>
              )}
              </div>
            </div>
          </section>
        </div>
      </section>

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
