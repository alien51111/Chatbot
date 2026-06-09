import {
  AI_REVIEW_CONVERSATIONS,
  ALL_PLATFORM_CONVERSATIONS,
  SUPPORT_CONVERSATIONS,
  type PlatformChannel,
  type PlatformConversation,
} from "@/lib/platformConversations";
import {
  QUALIFICATION_APPLICANTS,
  parseTimeAgoToDaysApprox,
  type Period,
} from "@/lib/qualificationApplicants";

export type DashboardPeriod = "today" | "lastWeek" | "lastMonth" | "lastThreeMonths";

export const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  today: "Today",
  lastWeek: "Last week",
  lastMonth: "Last month",
  lastThreeMonths: "Last 3 months",
};

export const PERIOD_ORDER: DashboardPeriod[] = ["today", "lastWeek", "lastMonth", "lastThreeMonths"];

/** Fixed anchor so SSR/client charts match. */
const CHART_ANCHOR = new Date("2026-05-13T12:00:00Z");

function dashboardPeriodMaxDays(period: DashboardPeriod): number {
  switch (period) {
    case "today":
      return 1;
    case "lastWeek":
      return 7;
    case "lastMonth":
      return 30;
    case "lastThreeMonths":
    default:
      return 90;
  }
}

function inDashboardPeriod(daysAgo: number, period: DashboardPeriod): boolean {
  return daysAgo >= 0 && daysAgo < dashboardPeriodMaxDays(period);
}

function weekdayShortForBucket(bucket: number): string {
  const d = new Date(CHART_ANCHOR);
  d.setUTCDate(d.getUTCDate() - bucket);
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

function qualWeekChartLabels(): string[] {
  const labels: string[] = [];
  for (let b = 6; b >= 0; b -= 1) labels.push(weekdayShortForBucket(b));
  return labels;
}

export type DashboardRecentActivity = {
  name: string;
  snippet: string;
  time: string;
  status: "qualified" | "pending" | "escalated";
};

export type DashboardMetrics = {
  conversations: number;
  qualified: number;
  notQualified: number;
  pending: number;
  avgResponseMin: number;
  openComplaints: number;
  channels: { label: string; val: number }[];
  areaDaySamples: { day: string; insta: number; fb: number; wa: number }[];
  recentActivity: DashboardRecentActivity[];
};

function filterApplicantsForDashboard(period: DashboardPeriod) {
  const max = dashboardPeriodMaxDays(period);
  return QUALIFICATION_APPLICANTS.filter((a) => {
    const d = parseTimeAgoToDaysApprox(a.timeAgo);
    return d >= 0 && d < max;
  });
}

function countQualificationStatuses(applicants: typeof QUALIFICATION_APPLICANTS) {
  let qualified = 0;
  let notQualified = 0;
  let pending = 0;
  for (const a of applicants) {
    if (a.status === "Qualified") qualified += 1;
    else if (a.status === "Not Qualified") notQualified += 1;
    else pending += 1;
  }
  return { qualified, notQualified, pending };
}

function buildChannelBars(convs: PlatformConversation[]): { label: string; val: number }[] {
  const tally: Record<PlatformChannel, number> = { WhatsApp: 0, Facebook: 0, Instagram: 0 };
  for (const c of convs) {
    tally[c.channel] += 1;
  }
  return [
    { label: "Facebook", val: tally.Facebook },
    { label: "Instagram", val: tally.Instagram },
    { label: "WhatsApp", val: tally.WhatsApp },
  ];
}

function buildAreaDaySamples(
  convs: PlatformConversation[],
  period: DashboardPeriod
): { day: string; insta: number; fb: number; wa: number }[] {
  const maxDays = dashboardPeriodMaxDays(period);
  const binW = maxDays / 7;
  const samples: { day: string; insta: number; fb: number; wa: number }[] = [];
  for (let b = 6; b >= 0; b -= 1) {
    const lo = b * binW;
    const hi = (b + 1) * binW;
    const inBucket = convs.filter((c) => c.daysAgo >= lo && c.daysAgo < hi);
    const day = maxDays <= 7 ? weekdayShortForBucket(b) : `S${7 - b}`;
    samples.push({
      day,
      insta: inBucket.filter((c) => c.channel === "Instagram").length,
      fb: inBucket.filter((c) => c.channel === "Facebook").length,
      wa: inBucket.filter((c) => c.channel === "WhatsApp").length,
    });
  }
  return samples;
}

function buildRecentActivity(convs: PlatformConversation[]): DashboardRecentActivity[] {
  const sorted = [...convs].sort((a, b) => a.daysAgo - b.daysAgo);
  return sorted.slice(0, 3).map((c) => ({
    name: c.name,
    snippet: c.snippet,
    time: c.timeLabel,
    status: c.activityStatus,
  }));
}

export function getDashboardMetrics(period: DashboardPeriod): DashboardMetrics {
  const convs = ALL_PLATFORM_CONVERSATIONS.filter((c) => inDashboardPeriod(c.daysAgo, period));
  const applicants = filterApplicantsForDashboard(period);
  const { qualified, notQualified, pending } = countQualificationStatuses(applicants);

  const openComplaints = convs.filter((c) => c.escalated).length;
  const responseSum = convs.reduce((a, c) => a + c.responseTimeMin, 0);
  const avgResponseMin =
    convs.length === 0 ? 0 : Math.round((responseSum / convs.length) * 10) / 10;

  const channels = buildChannelBars(convs);

  const convsLastWeek = ALL_PLATFORM_CONVERSATIONS.filter((c) => inDashboardPeriod(c.daysAgo, "lastWeek"));
  const areaDaySamples = buildAreaDaySamples(convsLastWeek, "lastWeek");
  const recentActivity = buildRecentActivity(convs);

  return {
    conversations: convs.length,
    qualified,
    notQualified,
    pending,
    avgResponseMin,
    openComplaints,
    channels,
    areaDaySamples,
    recentActivity,
  };
}

function qualPeriodMaxDays(qualPeriod: Period): number {
  switch (qualPeriod) {
    case "day":
      return 1;
    case "week":
      return 7;
    case "month":
    default:
      return 30;
  }
}

function filterApplicantsForQualPeriod(qualPeriod: Period) {
  const max = qualPeriodMaxDays(qualPeriod);
  return QUALIFICATION_APPLICANTS.filter((a) => {
    const d = parseTimeAgoToDaysApprox(a.timeAgo);
    return d >= 0 && d < max;
  });
}

function bucketApplicantsForPreviousQualPeriod(qualPeriod: Period) {
  const lo = qualPeriodMaxDays(qualPeriod);
  const hi = lo * 2;
  return QUALIFICATION_APPLICANTS.filter((a) => {
    const d = parseTimeAgoToDaysApprox(a.timeAgo);
    return d >= lo && d < hi;
  });
}

/** Prior-window totals for trend tiles on the qualifications page. */
export function getQualificationPreviousVolume(qualPeriod: Period): { q: number; nq: number; p: number } {
  const aps = bucketApplicantsForPreviousQualPeriod(qualPeriod);
  const { qualified, notQualified, pending } = countQualificationStatuses(aps);
  return { q: qualified, nq: notQualified, p: pending };
}

function splitIntoBuckets<T>(items: T[], bucketCount: number): T[][] {
  if (bucketCount <= 0) return [];
  if (items.length === 0) return Array.from({ length: bucketCount }, () => []);
  const size = Math.ceil(items.length / bucketCount);
  const out: T[][] = [];
  for (let i = 0; i < bucketCount; i += 1) {
    out.push(items.slice(i * size, (i + 1) * size));
  }
  return out;
}

function countStatusInBucket(bucket: typeof QUALIFICATION_APPLICANTS) {
  return countQualificationStatuses(bucket);
}

export function getQualificationVolumeSeries(qualPeriod: Period): {
  labels: string[];
  qualified: number[];
  notQualified: number[];
  pending: number[];
} {
  const filtered = filterApplicantsForQualPeriod(qualPeriod);
  const withDays = filtered.map((a) => ({
    a,
    days: parseTimeAgoToDaysApprox(a.timeAgo),
  }));
  withDays.sort((x, y) => x.days - y.days);

  if (qualPeriod === "day") {
    const labels = ["6am", "10am", "2pm", "6pm"];
    const buckets = splitIntoBuckets(
      withDays.map((x) => x.a),
      4
    );
    const qualified: number[] = [];
    const notQualified: number[] = [];
    const pending: number[] = [];
    for (const b of buckets) {
      const c = countStatusInBucket(b);
      qualified.push(c.qualified);
      notQualified.push(c.notQualified);
      pending.push(c.pending);
    }
    return { labels, qualified, notQualified, pending };
  }

  if (qualPeriod === "week") {
    const labels = qualWeekChartLabels();
    const byDay: typeof QUALIFICATION_APPLICANTS[] = Array.from({ length: 7 }, () => []);
    for (const { a, days } of withDays) {
      const idx = Math.min(6, Math.max(0, Math.floor(days)));
      const arr = byDay[idx];
      if (arr) arr.push(a);
    }
    const qualified: number[] = [];
    const notQualified: number[] = [];
    const pending: number[] = [];
    for (let b = 6; b >= 0; b -= 1) {
      const c = countStatusInBucket(byDay[b] ?? []);
      qualified.push(c.qualified);
      notQualified.push(c.notQualified);
      pending.push(c.pending);
    }
    return { labels, qualified, notQualified, pending };
  }

  const labels = ["Week 1", "Week 2", "Week 3", "Week 4"];
  const byWeek: typeof QUALIFICATION_APPLICANTS[] = Array.from({ length: 4 }, () => []);
  for (const { a, days } of withDays) {
    const w = Math.min(3, Math.max(0, Math.floor(days / 7)));
    const arr = byWeek[w];
    if (arr) arr.push(a);
  }
  const qualified: number[] = [];
  const notQualified: number[] = [];
  const pending: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const c = countStatusInBucket(byWeek[i] ?? []);
    qualified.push(c.qualified);
    notQualified.push(c.notQualified);
    pending.push(c.pending);
  }
  return { labels, qualified, notQualified, pending };
}

export function getQualificationLeadsByChannel(): Array<{ channel: "WhatsApp" | "Facebook" | "Instagram"; count: number; pct: number }> {
  const tally = { WhatsApp: 0, Facebook: 0, Instagram: 0 };
  for (const a of QUALIFICATION_APPLICANTS) {
    if (a.channel === "Facebook") tally.Facebook += 1;
    else if (a.channel === "Instagram") tally.Instagram += 1;
    else tally.WhatsApp += 1;
  }
  const total = tally.WhatsApp + tally.Facebook + tally.Instagram;
  return (["WhatsApp", "Facebook", "Instagram"] as const).map((c) => ({
    channel: c,
    count: tally[c],
    pct: total === 0 ? 0 : Math.round((tally[c] / total) * 100),
  }));
}

export function qualTrendLabel(current: number, previous: number): { delta: string; trend: "up" | "down" } {
  if (previous <= 0) return { delta: "— vs last period", trend: "up" };
  const pct = Math.round(((current - previous) / previous) * 100);
  const sign = pct > 0 ? "+" : "";
  return { delta: `${sign}${pct}% vs last period`, trend: pct >= 0 ? "up" : "down" };
}

export function getSupportSidebarCounts() {
  const inbox = SUPPORT_CONVERSATIONS.length;
  const important = SUPPORT_CONVERSATIONS.filter((c) => c.important).length;
  const drafts = SUPPORT_CONVERSATIONS.filter((c) => c.isDraft).length;
  const myAssigned = SUPPORT_CONVERSATIONS.filter((c) => c.assignedToMe).length;
  const teamQueue = Math.max(0, inbox - myAssigned);

  const channels = { facebook: 0, instagram: 0, whatsapp: 0 };
  for (const c of SUPPORT_CONVERSATIONS) {
    if (c.channel === "Facebook") channels.facebook += 1;
    else if (c.channel === "Instagram") channels.instagram += 1;
    else channels.whatsapp += 1;
  }

  const status = { unread: 0, inProgress: 0, resolved: 0, escalated: 0 };
  for (const c of SUPPORT_CONVERSATIONS) {
    if (c.escalated) {
      status.escalated += 1;
      continue;
    }
    const s = c.supportStatus;
    if (s === "unread") status.unread += 1;
    else if (s === "in_progress") status.inProgress += 1;
    else if (s === "resolved") status.resolved += 1;
    else if (s === "escalated") status.escalated += 1;
  }

  const issue = { complaint: 0, general: 0, loan: 0, other: 0 };
  for (const c of SUPPORT_CONVERSATIONS) {
    const t = c.issueType;
    if (t === "complaint") issue.complaint += 1;
    else if (t === "general") issue.general += 1;
    else if (t === "loan") issue.loan += 1;
    else if (t === "other") issue.other += 1;
  }

  return {
    menu: { inbox, important, drafts, myAssigned, teamQueue },
    channels,
    status,
    issue,
  } as const;
}

export function getAiReviewSidebarCounts() {
  const all = AI_REVIEW_CONVERSATIONS.length;
  const needsReview = AI_REVIEW_CONVERSATIONS.filter((c) => c.needsAiReview).length;
  const escalated = AI_REVIEW_CONVERSATIONS.filter((c) => c.escalated).length;
  const channels = { facebook: 0, instagram: 0, whatsapp: 0 };
  for (const c of AI_REVIEW_CONVERSATIONS) {
    if (c.channel === "Facebook") channels.facebook += 1;
    else if (c.channel === "Instagram") channels.instagram += 1;
    else channels.whatsapp += 1;
  }
  return {
    menu: { all, needsReview, escalated },
    channels,
  };
}
