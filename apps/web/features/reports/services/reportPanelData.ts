import {
  ALL_PLATFORM_CONVERSATIONS,
  SUPPORT_CONVERSATIONS,
  type PlatformChannel,
  type PlatformConversation,
} from "@/lib/platformConversations";
import { QUALIFICATION_APPLICANTS, parseTimeAgoToDaysApprox, type Applicant, type Channel } from "@/lib/qualificationApplicants";

/** Same anchor as dashboard charts — keeps SSR/client aligned. */
export const REPORT_DATA_ANCHOR = new Date("2026-05-13T12:00:00Z");

export type ReportChannelFilter = "All" | PlatformChannel;

export type ReportTabId = "overview" | "volume" | "channel" | "geographic" | "agent";

export type ReportFilters = {
  startISO: string;
  endISO: string;
  channel: ReportChannelFilter;
};

const MS_PER_DAY = 86400000;

function parseISODateUTC(iso: string): Date {
  const parts = iso.split("-").map((x) => parseInt(x, 10));
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, m - 1, d));
}

function utcDayKey(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function inClosedDateRange(d: Date, start: Date, end: Date): boolean {
  const t = utcDayKey(d);
  return t >= utcDayKey(start) && t <= utcDayKey(end);
}

function convOccurredAt(c: PlatformConversation): Date {
  return new Date(REPORT_DATA_ANCHOR.getTime() - c.daysAgo * MS_PER_DAY);
}

function applicantOccurredAt(a: Applicant): Date {
  return new Date(REPORT_DATA_ANCHOR.getTime() - parseTimeAgoToDaysApprox(a.timeAgo) * MS_PER_DAY);
}

function channelMatchesConversation(c: PlatformConversation, filter: ReportChannelFilter): boolean {
  if (filter === "All") return true;
  return c.channel === filter;
}

function channelMatchesApplicant(a: Applicant, filter: ReportChannelFilter): boolean {
  if (filter === "All") return true;
  return a.channel === filter;
}

function formatRangeSubtitle(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" };
  const a = start.toLocaleDateString("en-US", opts);
  const b = end.toLocaleDateString("en-US", opts);
  return `${a} — ${b}`;
}

function addUTCMonths(d: Date, delta: number): Date {
  const nd = new Date(d.getTime());
  nd.setUTCMonth(nd.getUTCMonth() + delta);
  return nd;
}

function monthBuckets(start: Date, end: Date): { key: string; label: string; monthStart: Date; monthEnd: Date }[] {
  const out: { key: string; label: string; monthStart: Date; monthEnd: Date }[] = [];
  let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endMonth = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1);

  while (utcDayKey(cur) <= endMonth) {
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth();
    const monthStart = new Date(Date.UTC(y, m, 1));
    const monthEnd = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
    const label = cur.toLocaleDateString("en-US", { month: "short" });
    out.push({
      key: `${y}-${m}`,
      label,
      monthStart,
      monthEnd,
    });
    cur = addUTCMonths(cur, 1);
  }
  return out;
}

function applicantInBucket(a: Applicant, bucket: { monthStart: Date; monthEnd: Date }, rangeStart: Date, rangeEnd: Date): boolean {
  const d = applicantOccurredAt(a);
  if (!inClosedDateRange(d, rangeStart, rangeEnd)) return false;
  return utcDayKey(d) >= utcDayKey(bucket.monthStart) && utcDayKey(d) <= utcDayKey(bucket.monthEnd);
}

export function formatResponseDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0s";
  const totalSec = Math.round(minutes * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

type Trend = {
  pct: number;
  up: boolean;
  label: string;
  positiveIsGood: boolean;
};

function trendVsPrevious(current: number, previous: number, positiveIsGood: boolean): Trend {
  if (previous <= 0) {
    return { pct: 0, up: true, label: "— vs last period", positiveIsGood };
  }
  const raw = Math.round(((current - previous) / previous) * 100);
  const up = raw >= 0;
  const arrow = raw > 0 ? "↑" : raw < 0 ? "↓" : "→";
  if (!positiveIsGood) {
    const worse = up;
    return {
      pct: Math.abs(raw),
      up,
      label: `${arrow} ${Math.abs(raw)}% ${worse ? "slower" : "faster"}`,
      positiveIsGood: false,
    };
  }
  return {
    pct: Math.abs(raw),
    up,
    label: `${arrow} ${Math.abs(raw)}% vs last period`,
    positiveIsGood: true,
  };
}

export type AgentReportRow = {
  agent: string;
  conversations: number;
  resolved: number;
  escalated: number;
  qualificationRatePct: number;
  avgResponseMin: number;
  avgResponseLabel: string;
  statusLabel: string;
  statusTone: "top" | "ok" | "warn" | "bad";
};

function classifyAgent(
  pctResolved: number,
  avgResp: number,
  teamAvgResp: number,
  teamAvgResolvedPct: number
): { statusLabel: string; statusTone: AgentReportRow["statusTone"] } {
  if (pctResolved >= Math.max(75, teamAvgResolvedPct) && avgResp <= teamAvgResp * 1.15) {
    return { statusLabel: "Top Performer", statusTone: "top" };
  }
  if (pctResolved >= Math.min(teamAvgResolvedPct, 50) && avgResp <= teamAvgResp * 1.35) {
    return { statusLabel: "On Target", statusTone: "ok" };
  }
  if (pctResolved >= 25 || avgResp <= teamAvgResp * 1.6) {
    return { statusLabel: "Needs Review", statusTone: "warn" };
  }
  return { statusLabel: "Below Target", statusTone: "bad" };
}

export function getAgentPerformanceRows(
  filters: ReportFilters
): { rows: AgentReportRow[]; teamAvgResp: number; teamAvgResolvedPct: number } {
  const start = parseISODateUTC(filters.startISO);
  const end = parseISODateUTC(filters.endISO);
  const supportInRange = SUPPORT_CONVERSATIONS.filter(
    (c) =>
      inClosedDateRange(convOccurredAt(c), start, end) &&
      channelMatchesConversation(c, filters.channel) &&
      c.handlerAgent
  );

  const byAgent = new Map<string, PlatformConversation[]>();
  for (const c of supportInRange) {
    const name = c.handlerAgent!;
    if (!byAgent.has(name)) byAgent.set(name, []);
    byAgent.get(name)!.push(c);
  }

  const teamAvgResp =
    supportInRange.length === 0
      ? 0
      : Math.round((supportInRange.reduce((a, c) => a + c.responseTimeMin, 0) / supportInRange.length) * 10) / 10;

  const teamResolvedPct =
    supportInRange.length === 0
      ? 0
      : Math.round((supportInRange.filter((c) => c.supportStatus === "resolved").length / supportInRange.length) * 100);

  const rows: AgentReportRow[] = [];
  for (const [agent, convs] of byAgent) {
    const resolved = convs.filter((c) => c.supportStatus === "resolved").length;
    const escalated = convs.filter((c) => c.escalated).length;
    const avgResponseMin =
      convs.length === 0 ? 0 : Math.round((convs.reduce((a, c) => a + c.responseTimeMin, 0) / convs.length) * 10) / 10;
    const pctResolved = convs.length === 0 ? 0 : Math.round((resolved / convs.length) * 100);
    const { statusLabel, statusTone } = classifyAgent(pctResolved, avgResponseMin, teamAvgResp || 4, teamResolvedPct || 40);
    rows.push({
      agent,
      conversations: convs.length,
      resolved,
      escalated,
      qualificationRatePct: pctResolved,
      avgResponseMin,
      avgResponseLabel: formatResponseDuration(avgResponseMin),
      statusLabel,
      statusTone,
    });
  }

  rows.sort((a, b) => b.conversations - a.conversations);
  return { rows, teamAvgResp, teamAvgResolvedPct: teamResolvedPct };
}

export type GeographicRow = {
  label: string;
  qualified: number;
  assessed: number;
  qualRatePct: number;
};

function rollupApplicantsByField(
  applicants: Applicant[],
  field: "branch" | "location"
): GeographicRow[] {
  const m = new Map<string, { assessed: number; qualified: number }>();
  for (const a of applicants) {
    const raw = field === "branch" ? a.branch : a.location;
    const label = raw?.trim() || "—";
    let o = m.get(label);
    if (!o) {
      o = { assessed: 0, qualified: 0 };
      m.set(label, o);
    }
    o.assessed += 1;
    if (a.status === "Qualified") o.qualified += 1;
  }
  const rows: GeographicRow[] = [...m.entries()].map(([label, v]) => ({
    label,
    qualified: v.qualified,
    assessed: v.assessed,
    qualRatePct: v.assessed === 0 ? 0 : Math.round((v.qualified / v.assessed) * 100),
  }));
  rows.sort((a, b) => b.qualified - a.qualified || b.assessed - a.assessed);
  return rows;
}

/** Qualified vs assessed applicants grouped by Vitas branch and by region (location). */
export function getGeographicDistribution(filters: ReportFilters): {
  byBranch: GeographicRow[];
  byRegion: GeographicRow[];
  totalQualified: number;
  totalAssessed: number;
} {
  const start = parseISODateUTC(filters.startISO);
  const end = parseISODateUTC(filters.endISO);
  const applicantsFiltered = QUALIFICATION_APPLICANTS.filter(
    (a) => inClosedDateRange(applicantOccurredAt(a), start, end) && channelMatchesApplicant(a, filters.channel)
  );
  const byBranch = rollupApplicantsByField(applicantsFiltered, "branch");
  const byRegion = rollupApplicantsByField(applicantsFiltered, "location");
  const totalQualified = applicantsFiltered.filter((a) => a.status === "Qualified").length;
  const totalAssessed = applicantsFiltered.length;
  return { byBranch, byRegion, totalQualified, totalAssessed };
}

export type MonthlyReportSnapshot = {
  rangeLabel: string;
  filterChips: string;
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  kpi: {
    totalConversations: number;
    totalTrend: Trend;
    qualifiedLeads: number;
    qualifiedTrend: Trend;
    conversionRatePct: number;
    conversionTrend: Trend;
    acceptedLoans: number;
    avgResponseMin: number;
    avgResponseLabel: string;
    responseTrend: Trend;
  };
  conversationBars: {
    label: string;
    labelFull: string;
    qualified: number;
    notQualified: number;
  }[];
  conversionLine: {
    label: string;
    labelFull: string;
    pct: number;
    assessed: number;
    qualified: number;
  }[];
  funnel: { assessed: number; qualified: number; notQualified: number; pending: number; offerAccepted: number };
  channelPerformance: { channel: Channel; conversations: number; qualified: number; qualRatePct: number }[];
};

export function defaultReportFilters(): ReportFilters {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return {
    startISO: start.toISOString().slice(0, 10),
    endISO: end.toISOString().slice(0, 10),
    channel: "All",
  };
}

export function getMonthlyReportSnapshot(filters: ReportFilters): MonthlyReportSnapshot {
  const start = parseISODateUTC(filters.startISO);
  const end = parseISODateUTC(filters.endISO);
  const rangeDays =
    Math.max(1, Math.round((utcDayKey(end) - utcDayKey(start)) / 86400000) + 1);
  const prevEnd = new Date(start.getTime() - MS_PER_DAY);
  const prevStart = new Date(prevEnd.getTime() - (rangeDays - 1) * MS_PER_DAY);

  const convsFiltered = ALL_PLATFORM_CONVERSATIONS.filter(
    (c) => inClosedDateRange(convOccurredAt(c), start, end) && channelMatchesConversation(c, filters.channel)
  );
  const convsPrev = ALL_PLATFORM_CONVERSATIONS.filter(
    (c) => inClosedDateRange(convOccurredAt(c), prevStart, prevEnd) && channelMatchesConversation(c, filters.channel)
  );

  const applicantsFiltered = QUALIFICATION_APPLICANTS.filter(
    (a) => inClosedDateRange(applicantOccurredAt(a), start, end) && channelMatchesApplicant(a, filters.channel)
  );
  const applicantsPrev = QUALIFICATION_APPLICANTS.filter(
    (a) => inClosedDateRange(applicantOccurredAt(a), prevStart, prevEnd) && channelMatchesApplicant(a, filters.channel)
  );

  const qualifiedLeads = applicantsFiltered.filter((a) => a.status === "Qualified").length;
  const qualifiedPrev = applicantsPrev.filter((a) => a.status === "Qualified").length;

  const acceptedLoans = applicantsFiltered.filter((a) => a.status === "Qualified" && a.loanOfferAccepted).length;

  const conversionRatePct =
    applicantsFiltered.length === 0
      ? 0
      : Math.round((qualifiedLeads / applicantsFiltered.length) * 100);
  const conversionPrevPct =
    applicantsPrev.length === 0
      ? 0
      : Math.round((qualifiedPrev / applicantsPrev.length) * 100);

  const avgResponseMin =
    convsFiltered.length === 0
      ? 0
      : Math.round((convsFiltered.reduce((a, c) => a + c.responseTimeMin, 0) / convsFiltered.length) * 10) / 10;
  const avgRespPrev =
    convsPrev.length === 0
      ? 0
      : Math.round((convsPrev.reduce((a, c) => a + c.responseTimeMin, 0) / convsPrev.length) * 10) / 10;

  const funnel = {
    assessed: applicantsFiltered.length,
    qualified: qualifiedLeads,
    notQualified: applicantsFiltered.filter((a) => a.status === "Not Qualified").length,
    pending: applicantsFiltered.filter((a) => a.status === "Pending").length,
    offerAccepted: acceptedLoans,
  };

  const buckets = monthBuckets(start, end);
  const conversationBars = buckets.map((b) => {
    const apps = applicantsFiltered.filter((a) => applicantInBucket(a, b, start, end));
    const qualified = apps.filter((x) => x.status === "Qualified").length;
    const notQualified = apps.filter((x) => x.status !== "Qualified").length;
    const labelFull = b.monthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return { label: b.label, labelFull, qualified, notQualified };
  });

  const conversionLine = buckets.map((b) => {
    const apps = applicantsFiltered.filter((a) => applicantInBucket(a, b, start, end));
    const qualified = apps.filter((x) => x.status === "Qualified").length;
    const assessed = apps.length;
    const denom = assessed || 1;
    const pct = Math.round((qualified / denom) * 100);
    const labelFull = b.monthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return { label: b.label, labelFull, pct, assessed, qualified };
  });

  const channelSet: Channel[] = ["WhatsApp", "Facebook", "Instagram"];
  const channelPerformance = channelSet.map((channel) => {
    const convs = ALL_PLATFORM_CONVERSATIONS.filter(
      (c) =>
        inClosedDateRange(convOccurredAt(c), start, end) &&
        (filters.channel === "All" || filters.channel === channel) &&
        c.channel === channel
    );
    const apps = applicantsFiltered.filter((a) => a.channel === channel);
    const qualified = apps.filter((a) => a.status === "Qualified").length;
    const qualRatePct = apps.length === 0 ? 0 : Math.round((qualified / apps.length) * 100);
    return { channel, conversations: convs.length, qualified, qualRatePct };
  }).filter((row) => row.conversations > 0 || row.qualified > 0);

  const filterChips = filters.channel === "All" ? "All Channels" : filters.channel;

  return {
    rangeLabel: formatRangeSubtitle(start, end),
    filterChips,
    start,
    end,
    prevStart,
    prevEnd,
    kpi: {
      totalConversations: convsFiltered.length,
      totalTrend: trendVsPrevious(convsFiltered.length, convsPrev.length, true),
      qualifiedLeads,
      qualifiedTrend: trendVsPrevious(qualifiedLeads, qualifiedPrev, true),
      conversionRatePct,
      conversionTrend: trendVsPrevious(conversionRatePct, conversionPrevPct, true),
      acceptedLoans,
      avgResponseMin,
      avgResponseLabel: formatResponseDuration(avgResponseMin),
      responseTrend: trendVsPrevious(avgResponseMin, avgRespPrev, false),
    },
    conversationBars,
    conversionLine,
    funnel,
    channelPerformance,
  };
}

/** Channel summary blocks for PDF page 2 (matches inbox channels). */
export type PdfChannelCard = {
  channel: string;
  dotRgb: [number, number, number];
  conversations: number;
  qualified: number;
  qualRatePct: number;
  avgResponseLabel: string;
};

export function getPdfChannelCards(filters: ReportFilters): PdfChannelCard[] {
  const start = parseISODateUTC(filters.startISO);
  const end = parseISODateUTC(filters.endISO);
  const rgb: Record<PlatformChannel, [number, number, number]> = {
    WhatsApp: [37, 211, 102],
    Facebook: [24, 119, 242],
    Instagram: [228, 64, 95],
  };
  const snapshot = getMonthlyReportSnapshot(filters);
  return (["WhatsApp", "Facebook", "Instagram"] as const).map((ch) => {
    const perf = snapshot.channelPerformance.find((p) => p.channel === ch);
    const convs = ALL_PLATFORM_CONVERSATIONS.filter(
      (c) =>
        inClosedDateRange(convOccurredAt(c), start, end) &&
        channelMatchesConversation(c, filters.channel) &&
        c.channel === ch
    );
    const avgMin =
      convs.length === 0 ? 0 : Math.round((convs.reduce((a, c) => a + c.responseTimeMin, 0) / convs.length) * 10) / 10;
    return {
      channel: ch,
      dotRgb: rgb[ch],
      conversations: perf?.conversations ?? convs.length,
      qualified: perf?.qualified ?? 0,
      qualRatePct: perf?.qualRatePct ?? 0,
      avgResponseLabel: formatResponseDuration(avgMin),
    };
  });
}

/** 4 time bands × 7 days (Sat→Fri), counts for peak-hours heatmap. */
export function getPdfPeakHoursHeatmap(filters: ReportFilters): { grid: number[][]; max: number } {
  const start = parseISODateUTC(filters.startISO);
  const end = parseISODateUTC(filters.endISO);
  const dayOrder = [6, 0, 1, 2, 3, 4, 5];
  const convs = ALL_PLATFORM_CONVERSATIONS.filter(
    (c) => inClosedDateRange(convOccurredAt(c), start, end) && channelMatchesConversation(c, filters.channel)
  );
  const grid: number[][] = Array.from({ length: 4 }, () => Array<number>(7).fill(0));
  for (const c of convs) {
    const d = convOccurredAt(c);
    const col = dayOrder.indexOf(d.getUTCDay());
    if (col < 0) continue;
    const h = d.getUTCHours();
    let row = -1;
    if (h >= 7 && h < 11) row = 0;
    else if (h >= 11 && h < 14) row = 1;
    else if (h >= 14 && h < 17) row = 2;
    else if (h >= 17 && h < 21) row = 3;
    if (row >= 0 && row < 4 && col >= 0 && col < 7) {
      const rowArr = grid[row];
      if (rowArr) rowArr[col] = (rowArr[col] ?? 0) + 1;
    }
  }
  const max = Math.max(1, ...grid.flat());
  return { grid, max };
}

export type PdfFunnelRow = {
  stage: string;
  whatsapp: number;
  facebook: number;
  instagram: number;
  total: number;
  pctDisplay: string;
};

export function getPdfQualificationFunnel(filters: ReportFilters): PdfFunnelRow[] {
  const start = parseISODateUTC(filters.startISO);
  const end = parseISODateUTC(filters.endISO);

  const convsFiltered = ALL_PLATFORM_CONVERSATIONS.filter(
    (c) => inClosedDateRange(convOccurredAt(c), start, end) && channelMatchesConversation(c, filters.channel)
  );

  const applicantsFiltered = QUALIFICATION_APPLICANTS.filter(
    (a) => inClosedDateRange(applicantOccurredAt(a), start, end) && channelMatchesApplicant(a, filters.channel)
  );

  type Ch = "WhatsApp" | "Facebook" | "Instagram";
  const entered = (ch: Ch) => convsFiltered.filter((c) => c.channel === ch).length;
  const completed = (ch: Ch) => applicantsFiltered.filter((a) => a.channel === ch && a.status !== "Pending").length;
  const qualifiedC = (ch: Ch) => applicantsFiltered.filter((a) => a.channel === ch && a.status === "Qualified").length;
  const loanAcc = (ch: Ch) =>
    applicantsFiltered.filter((a) => a.channel === ch && a.status === "Qualified" && a.loanOfferAccepted).length;

  const waE = entered("WhatsApp");
  const fbE = entered("Facebook");
  const igE = entered("Instagram");
  const enteredTotal = waE + fbE + igE;

  const pctOfEntered = (total: number) =>
    enteredTotal > 0 ? `${((total / enteredTotal) * 100).toFixed(1)}%` : "—";

  const cW = completed("WhatsApp");
  const cF = completed("Facebook");
  const cI = completed("Instagram");
  const cTot = cW + cF + cI;

  const qW = qualifiedC("WhatsApp");
  const qF = qualifiedC("Facebook");
  const qI = qualifiedC("Instagram");
  const qTot = qW + qF + qI;

  const lW = loanAcc("WhatsApp");
  const lF = loanAcc("Facebook");
  const lI = loanAcc("Instagram");
  const lTot = lW + lF + lI;

  return [
    {
      stage: "Entered flow",
      whatsapp: waE,
      facebook: fbE,
      instagram: igE,
      total: enteredTotal,
      pctDisplay: "100%",
    },
    {
      stage: "Completed qualification",
      whatsapp: cW,
      facebook: cF,
      instagram: cI,
      total: cTot,
      pctDisplay: pctOfEntered(cTot),
    },
    {
      stage: "Qualified",
      whatsapp: qW,
      facebook: qF,
      instagram: qI,
      total: qTot,
      pctDisplay: pctOfEntered(qTot),
    },
    {
      stage: "Loan accepted",
      whatsapp: lW,
      facebook: lF,
      instagram: lI,
      total: lTot,
      pctDisplay: pctOfEntered(lTot),
    },
  ];
}

export function reportTabForCardIndex(index: number): ReportTabId {
  switch (index) {
    case 1:
      return "channel";
    case 2:
      return "agent";
    case 3:
      return "volume";
    case 4:
      return "geographic";
    default:
      return "overview";
  }
}
