import {
  parseTimeAgoToDaysApprox,
  type Applicant,
  type Period,
} from "./qualificationApplicants";

/** Fixed anchor so SSR/client charts match. */
const CHART_ANCHOR = new Date("2026-05-13T12:00:00Z");

function applicantAgeDays(applicant: Applicant): number {
  if (applicant.createdAt) {
    return (Date.now() - new Date(applicant.createdAt).getTime()) / 86_400_000;
  }
  return parseTimeAgoToDaysApprox(applicant.timeAgo);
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

export function filterApplicantsForQualPeriod(applicants: Applicant[], qualPeriod: Period) {
  const max = qualPeriodMaxDays(qualPeriod);
  return applicants.filter((a) => {
    const d = applicantAgeDays(a);
    return d >= 0 && d < max;
  });
}

function bucketApplicantsForPreviousQualPeriod(applicants: Applicant[], qualPeriod: Period) {
  const lo = qualPeriodMaxDays(qualPeriod);
  const hi = lo * 2;
  return applicants.filter((a) => {
    const d = applicantAgeDays(a);
    return d >= lo && d < hi;
  });
}

export function countQualificationStatuses(applicants: Applicant[]) {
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

/** Lifetime totals for the statistics cards (not scoped to day/week/month). */
export function getQualificationAllTimeTotals(applicants: Applicant[]) {
  const { qualified, notQualified, pending } = countQualificationStatuses(applicants);
  return {
    totalAssessed: qualified + notQualified + pending,
    qualified,
    notQualified,
    pending,
  };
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

/** Prior-window totals for trend tiles on the qualifications page. */
export function getQualificationPreviousVolume(
  applicants: Applicant[],
  qualPeriod: Period,
): { q: number; nq: number; p: number } {
  const aps = bucketApplicantsForPreviousQualPeriod(applicants, qualPeriod);
  const { qualified, notQualified, pending } = countQualificationStatuses(aps);
  return { q: qualified, nq: notQualified, p: pending };
}

export function getQualificationVolumeSeries(
  applicants: Applicant[],
  qualPeriod: Period,
): {
  labels: string[];
  qualified: number[];
  notQualified: number[];
  pending: number[];
} {
  const filtered = filterApplicantsForQualPeriod(applicants, qualPeriod);
  const withDays = filtered.map((a) => ({
    a,
    days: applicantAgeDays(a),
  }));
  withDays.sort((x, y) => x.days - y.days);

  if (qualPeriod === "day") {
    const labels = ["6am", "10am", "2pm", "6pm"];
    const buckets = splitIntoBuckets(
      withDays.map((x) => x.a),
      4,
    );
    const qualified: number[] = [];
    const notQualified: number[] = [];
    const pending: number[] = [];
    for (const b of buckets) {
      const c = countQualificationStatuses(b);
      qualified.push(c.qualified);
      notQualified.push(c.notQualified);
      pending.push(c.pending);
    }
    return { labels, qualified, notQualified, pending };
  }

  if (qualPeriod === "week") {
    const labels = qualWeekChartLabels();
    const byDay: Applicant[][] = Array.from({ length: 7 }, () => []);
    for (const { a, days } of withDays) {
      const idx = Math.min(6, Math.max(0, Math.floor(days)));
      const arr = byDay[idx];
      if (arr) arr.push(a);
    }
    const qualified: number[] = [];
    const notQualified: number[] = [];
    const pending: number[] = [];
    for (let b = 6; b >= 0; b -= 1) {
      const c = countQualificationStatuses(byDay[b] ?? []);
      qualified.push(c.qualified);
      notQualified.push(c.notQualified);
      pending.push(c.pending);
    }
    return { labels, qualified, notQualified, pending };
  }

  const labels = ["Week 1", "Week 2", "Week 3", "Week 4"];
  const byWeek: Applicant[][] = Array.from({ length: 4 }, () => []);
  for (const { a, days } of withDays) {
    const w = Math.min(3, Math.max(0, Math.floor(days / 7)));
    const arr = byWeek[w];
    if (arr) arr.push(a);
  }
  const qualified: number[] = [];
  const notQualified: number[] = [];
  const pending: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const c = countQualificationStatuses(byWeek[i] ?? []);
    qualified.push(c.qualified);
    notQualified.push(c.notQualified);
    pending.push(c.pending);
  }
  return { labels, qualified, notQualified, pending };
}

export function getQualificationLeadsByChannel(
  applicants: Applicant[],
): Array<{ channel: "WhatsApp" | "Facebook" | "Instagram"; count: number; pct: number }> {
  const tally = { WhatsApp: 0, Facebook: 0, Instagram: 0 };
  for (const a of applicants) {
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

export function qualTrendLabel(
  current: number,
  previous: number,
): { delta: string; trend: "up" | "down" } {
  if (previous <= 0) return { delta: "— vs last period", trend: "up" };
  const pct = Math.round(((current - previous) / previous) * 100);
  const sign = pct > 0 ? "+" : "";
  return { delta: `${sign}${pct}% vs last period`, trend: pct >= 0 ? "up" : "down" };
}
