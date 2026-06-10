/**
 * Dashboard + Reports metrics derived from the shared demo dataset.
 *
 * Mirrors the backend analytics service logic so numbers stay consistent
 * with conversations, leads, messages, and team members elsewhere in the app.
 */

import type { DashboardMetrics, DashboardPeriod } from "@/features/dashboard/services/dashboardApi";
import type { ReportsSnapshot } from "@/features/reports/services/reportsApi";
import type { ReportFilters } from "@/features/reports/services/reportPanelData";
import { formatResponseDuration } from "@/features/reports/services/reportPanelData";
import type { ApiConversation } from "@/services/socket/types";
import type { ApiLead } from "@/features/qualifications/services/qualificationsApi";
import { MOCK_CONVERSATIONS } from "./mockConversations";
import { MOCK_LEADS } from "./mockLeads";
import { findMockUser } from "./mockTeam";
import { getMockMessages } from "./mockMessages";

const MS_PER_DAY = 86_400_000;

const ACTIVE_CONVERSATIONS = MOCK_CONVERSATIONS.filter((c) => !c.inTrash);

function periodDays(period: DashboardPeriod): number {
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

function parseIsoDate(iso: string): Date {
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

function channelLabel(raw: string): string {
  const c = raw.toLowerCase();
  if (c === "facebook" || c === "messenger") return "Facebook";
  if (c === "instagram") return "Instagram";
  return "WhatsApp";
}

function normalizeReportChannel(channel?: string): string {
  if (!channel || channel === "All") return "All";
  return channel;
}

function channelMatchesConversation(channel: string, filter: string): boolean {
  if (filter === "All") return true;
  return channelLabel(channel) === filter;
}

function channelMatchesLead(channel: string | null, filter: string): boolean {
  if (filter === "All") return true;
  if (!channel) return filter === "WhatsApp";
  return channelLabel(channel) === filter;
}

function conversationAt(row: ApiConversation): Date {
  return new Date(row.lastMessageAt ?? row.createdAt);
}

function leadAt(row: ApiLead): Date {
  return new Date(row.createdAt);
}

function formatTimeLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function activityStatusForConversation(row: ApiConversation): "qualified" | "pending" | "escalated" {
  if (row.isEscalated || row.status === "escalated" || row.activityStatus === "escalated") {
    return "escalated";
  }
  if (row.activityStatus === "qualified") return "qualified";
  return "pending";
}

function trendVsPrevious(current: number, previous: number, positiveIsGood: boolean) {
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

function formatRangeSubtitle(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" };
  return `${start.toLocaleDateString("en-US", opts)} — ${end.toLocaleDateString("en-US", opts)}`;
}

function monthBuckets(start: Date, end: Date) {
  const out: { key: string; label: string; monthStart: Date; monthEnd: Date }[] = [];
  let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endMonth = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1);

  while (utcDayKey(cur) <= endMonth) {
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth();
    const monthStart = new Date(Date.UTC(y, m, 1));
    const monthEnd = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
    out.push({
      key: `${y}-${m}`,
      label: cur.toLocaleDateString("en-US", { month: "short" }),
      monthStart,
      monthEnd,
    });
    cur = new Date(Date.UTC(y, m + 1, 1));
  }
  return out;
}

function firstResponseMinutesFromMessages(
  msgs: { senderType: string; createdAt: string }[],
): number | null {
  let firstCustomer: number | null = null;
  for (const m of msgs) {
    if (m.senderType === "customer") {
      firstCustomer = new Date(m.createdAt).getTime();
      break;
    }
  }
  if (firstCustomer === null) return null;
  for (const m of msgs) {
    if (m.senderType === "agent" || m.senderType === "ai") {
      const t = new Date(m.createdAt).getTime();
      if (t > firstCustomer) {
        const mins = (t - firstCustomer) / 60_000;
        if (mins >= 0 && mins <= 24 * 60) return Math.round(mins * 10) / 10;
        return null;
      }
    }
  }
  return null;
}

function buildResponseTimeMap(conversationIds: string[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const id of conversationIds) {
    const msgs = getMockMessages(id).map((m) => ({
      senderType: m.senderType,
      createdAt: m.createdAt,
    }));
    const minutes = firstResponseMinutesFromMessages(msgs);
    if (minutes !== null) result.set(id, minutes);
  }
  return result;
}

function averageResponseMinutes(map: Map<string, number>, ids: string[]): number {
  const values = ids.map((id) => map.get(id)).filter((v): v is number => v !== undefined);
  if (values.length === 0) return 0;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function classifyAgent(
  pctResolved: number,
  avgResp: number,
  teamAvgResp: number,
  teamAvgResolvedPct: number,
): { statusLabel: string; statusTone: "top" | "ok" | "warn" | "bad" } {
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

function buildVolumeSeries(
  conversations: ApiConversation[],
  start: Date,
  end: Date,
  channelFilter: string,
) {
  const filtered = conversations.filter(
    (row) =>
      inClosedDateRange(conversationAt(row), start, end) &&
      channelMatchesConversation(row.channel, channelFilter),
  );
  const rangeDays = Math.max(1, Math.round((utcDayKey(end) - utcDayKey(start)) / MS_PER_DAY) + 1);

  if (rangeDays <= 31) {
    const buckets: {
      label: string;
      labelFull: string;
      conversations: number;
      dayKey: number;
    }[] = [];
    let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    const endKey = utcDayKey(end);
    while (utcDayKey(cur) <= endKey) {
      buckets.push({
        label: cur.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        labelFull: cur.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
        conversations: 0,
        dayKey: utcDayKey(cur),
      });
      cur = new Date(cur.getTime() + MS_PER_DAY);
    }
    for (const row of filtered) {
      const key = utcDayKey(conversationAt(row));
      const bucket = buckets.find((b) => b.dayKey === key);
      if (bucket) bucket.conversations += 1;
    }
    return buckets.map(({ label, labelFull, conversations }) => ({
      label,
      labelFull,
      conversations,
    }));
  }

  const weekCount = Math.min(12, Math.max(1, Math.ceil(rangeDays / 7)));
  const buckets = Array.from({ length: weekCount }, (_, i) => {
    const weekStart = new Date(start.getTime() + i * 7 * MS_PER_DAY);
    const weekEnd = new Date(
      Math.min(start.getTime() + (i + 1) * 7 * MS_PER_DAY - 1, end.getTime()),
    );
    return {
      label: `W${i + 1}`,
      labelFull: `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
      conversations: 0,
      startKey: utcDayKey(weekStart),
      endKey: utcDayKey(weekEnd),
    };
  });
  for (const row of filtered) {
    const key = utcDayKey(conversationAt(row));
    const bucket = buckets.find((b) => key >= b.startKey && key <= b.endKey);
    if (bucket) bucket.conversations += 1;
  }
  return buckets.map(({ label, labelFull, conversations }) => ({
    label,
    labelFull,
    conversations,
  }));
}

function filterConversations(start: Date, end: Date, channelFilter = "All") {
  return ACTIVE_CONVERSATIONS.filter(
    (row) =>
      inClosedDateRange(conversationAt(row), start, end) &&
      channelMatchesConversation(row.channel, channelFilter),
  );
}

function filterLeads(start: Date, end: Date, channelFilter = "All") {
  return MOCK_LEADS.filter(
    (row) =>
      inClosedDateRange(leadAt(row), start, end) &&
      channelMatchesLead(row.channel, channelFilter),
  );
}

function countLeadStatuses(leads: ApiLead[]) {
  let qualified = 0;
  let notQualified = 0;
  let pending = 0;
  for (const lead of leads) {
    if (lead.qualificationStatus === "qualified") qualified += 1;
    else if (lead.qualificationStatus === "not_qualified") notQualified += 1;
    else pending += 1;
  }
  return { qualified, notQualified, pending };
}

function buildChannelBars(conversations: ApiConversation[]) {
  const tally = { Facebook: 0, Instagram: 0, WhatsApp: 0 };
  for (const row of conversations) {
    const label = channelLabel(row.channel) as keyof typeof tally;
    tally[label] += 1;
  }
  return [
    { label: "Facebook", val: tally.Facebook },
    { label: "Instagram", val: tally.Instagram },
    { label: "WhatsApp", val: tally.WhatsApp },
  ];
}

function buildAreaDaySamples(conversations: ApiConversation[], maxDays: number) {
  const binW = maxDays / 7;
  const now = Date.now();
  const samples: { day: string; insta: number; fb: number; wa: number }[] = [];

  for (let b = 6; b >= 0; b -= 1) {
    const lo = b * binW;
    const hi = (b + 1) * binW;
    const inBucket = conversations.filter((row) => {
      const daysAgo = (now - conversationAt(row).getTime()) / MS_PER_DAY;
      return daysAgo >= lo && daysAgo < hi;
    });

    const day =
      maxDays <= 7
        ? new Date(now - b * MS_PER_DAY).toLocaleDateString("en-US", { weekday: "short" })
        : `S${7 - b}`;

    samples.push({
      day,
      insta: inBucket.filter((row) => channelLabel(row.channel) === "Instagram").length,
      fb: inBucket.filter((row) => channelLabel(row.channel) === "Facebook").length,
      wa: inBucket.filter((row) => channelLabel(row.channel) === "WhatsApp").length,
    });
  }

  return samples;
}

function buildRecentActivity(conversations: ApiConversation[]) {
  return [...conversations]
    .sort((a, b) => conversationAt(b).getTime() - conversationAt(a).getTime())
    .slice(0, 3)
    .map((row) => ({
      name: row.customerName?.trim() || "Customer",
      snippet: row.lastMessageSnippet?.trim() || "",
      time: formatTimeLabel(row.lastMessageAt ?? row.createdAt),
      status: activityStatusForConversation(row),
    }));
}

export function getMockDashboardMetrics(period: DashboardPeriod = "lastMonth"): DashboardMetrics {
  const maxDays = periodDays(period);
  const end = new Date();
  const start = new Date(end.getTime() - maxDays * MS_PER_DAY);

  const convsInPeriod = filterConversations(start, end);
  const lastWeekStart = new Date(end.getTime() - 7 * MS_PER_DAY);
  const convsLastWeek = filterConversations(lastWeekStart, end);
  const leadsInPeriod = filterLeads(start, end);
  const { qualified, notQualified, pending } = countLeadStatuses(leadsInPeriod);

  const openComplaints = convsInPeriod.filter(
    (row) => row.isEscalated || row.issueType === "complaint" || row.status === "escalated",
  ).length;

  const responseMap = buildResponseTimeMap(convsInPeriod.map((c) => c.id));
  const avgResponseMin = averageResponseMinutes(
    responseMap,
    convsInPeriod.map((c) => c.id),
  );

  return {
    period,
    conversations: convsInPeriod.length,
    qualified,
    notQualified,
    pending,
    avgResponseMin,
    openComplaints,
    channels: buildChannelBars(convsInPeriod),
    recentActivity: buildRecentActivity(convsInPeriod),
    areaDaySamples: buildAreaDaySamples(convsLastWeek, 7),
  };
}

export function getMockReportsSnapshot(filters: ReportFilters): ReportsSnapshot {
  const startISO = filters.startISO;
  const endISO = filters.endISO;
  const channel = normalizeReportChannel(filters.channel);

  const start = parseIsoDate(startISO);
  const end = parseIsoDate(endISO);
  const rangeDays = Math.max(1, Math.round((utcDayKey(end) - utcDayKey(start)) / MS_PER_DAY) + 1);
  const prevEnd = new Date(start.getTime() - MS_PER_DAY);
  const prevStart = new Date(prevEnd.getTime() - (rangeDays - 1) * MS_PER_DAY);

  const convsFiltered = filterConversations(start, end, channel);
  const convsPrev = filterConversations(prevStart, prevEnd, channel);
  const leadsFiltered = filterLeads(start, end, channel);
  const leadsPrev = filterLeads(prevStart, prevEnd, channel);

  const responseTimes = buildResponseTimeMap(convsFiltered.map((row) => row.id));
  const responseTimesPrev = buildResponseTimeMap(convsPrev.map((row) => row.id));

  const qualifiedLeads = leadsFiltered.filter((l) => l.qualificationStatus === "qualified").length;
  const qualifiedPrev = leadsPrev.filter((l) => l.qualificationStatus === "qualified").length;
  const acceptedLoans = leadsFiltered.filter(
    (l) => l.qualificationStatus === "qualified" && l.loanOfferAccepted,
  ).length;

  const conversionRatePct =
    leadsFiltered.length === 0 ? 0 : Math.round((qualifiedLeads / leadsFiltered.length) * 100);
  const conversionPrevPct =
    leadsPrev.length === 0 ? 0 : Math.round((qualifiedPrev / leadsPrev.length) * 100);

  const avgResponseMin = averageResponseMinutes(
    responseTimes,
    convsFiltered.map((row) => row.id),
  );
  const avgRespPrev = averageResponseMinutes(
    responseTimesPrev,
    convsPrev.map((row) => row.id),
  );

  const funnel = {
    assessed: leadsFiltered.length,
    qualified: qualifiedLeads,
    notQualified: leadsFiltered.filter((l) => l.qualificationStatus === "not_qualified").length,
    pending: leadsFiltered.filter((l) => l.qualificationStatus === "pending").length,
    offerAccepted: acceptedLoans,
  };

  const buckets = monthBuckets(start, end);
  const conversationBars = buckets.map((bucket) => {
    const apps = leadsFiltered.filter(
      (lead) =>
        utcDayKey(leadAt(lead)) >= utcDayKey(bucket.monthStart) &&
        utcDayKey(leadAt(lead)) <= utcDayKey(bucket.monthEnd),
    );
    return {
      label: bucket.label,
      labelFull: bucket.monthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      qualified: apps.filter((a) => a.qualificationStatus === "qualified").length,
      notQualified: apps.filter((a) => a.qualificationStatus !== "qualified").length,
    };
  });

  const conversionLine = buckets.map((bucket) => {
    const apps = leadsFiltered.filter(
      (lead) =>
        utcDayKey(leadAt(lead)) >= utcDayKey(bucket.monthStart) &&
        utcDayKey(leadAt(lead)) <= utcDayKey(bucket.monthEnd),
    );
    const qualified = apps.filter((a) => a.qualificationStatus === "qualified").length;
    const assessed = apps.length;
    return {
      label: bucket.label,
      labelFull: bucket.monthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      pct: assessed === 0 ? 0 : Math.round((qualified / assessed) * 100),
      assessed,
      qualified,
    };
  });

  const channelSet = ["WhatsApp", "Facebook", "Instagram"] as const;
  const channelPerformance = channelSet
    .map((ch) => {
      const convs = convsFiltered.filter((row) => channelLabel(row.channel) === ch);
      const apps = leadsFiltered.filter((lead) => channelLabel(lead.channel ?? "") === ch);
      const qualified = apps.filter((a) => a.qualificationStatus === "qualified").length;
      return {
        channel: ch,
        conversations: convs.length,
        qualified,
        qualRatePct: apps.length === 0 ? 0 : Math.round((qualified / apps.length) * 100),
      };
    })
    .filter((row) => row.conversations > 0 || row.qualified > 0);

  const rollupGeographic = (field: "branch" | "location") => {
    const map = new Map<string, { assessed: number; qualified: number }>();
    for (const lead of leadsFiltered) {
      const raw = field === "branch" ? lead.branch : lead.location;
      const label = raw?.trim() || "—";
      const entry = map.get(label) ?? { assessed: 0, qualified: 0 };
      entry.assessed += 1;
      if (lead.qualificationStatus === "qualified") entry.qualified += 1;
      map.set(label, entry);
    }
    return [...map.entries()]
      .map(([label, value]) => ({
        label,
        qualified: value.qualified,
        assessed: value.assessed,
        qualRatePct:
          value.assessed === 0 ? 0 : Math.round((value.qualified / value.assessed) * 100),
      }))
      .sort((a, b) => b.qualified - a.qualified || b.assessed - a.assessed);
  };

  const geographic = {
    byBranch: rollupGeographic("branch"),
    byRegion: rollupGeographic("location"),
    totalQualified: qualifiedLeads,
    totalAssessed: leadsFiltered.length,
  };

  const supportInRange = convsFiltered.filter((row) => row.assignedAgentId);
  const byAgent = new Map<string, ApiConversation[]>();
  for (const row of supportInRange) {
    const id = row.assignedAgentId!;
    if (!byAgent.has(id)) byAgent.set(id, []);
    byAgent.get(id)!.push(row);
  }

  const teamAvgResp = avgResponseMin;
  const teamResolvedPct =
    supportInRange.length === 0
      ? 0
      : Math.round(
          (supportInRange.filter((row) => row.status === "resolved" || row.status === "closed")
            .length /
            supportInRange.length) *
            100,
        );

  const agentRows = [...byAgent.entries()].map(([agentId, convs]) => {
    const agent = findMockUser(agentId)?.fullName ?? "Agent";
    const resolved = convs.filter((row) => row.status === "resolved" || row.status === "closed").length;
    const escalated = convs.filter((row) => row.isEscalated || row.status === "escalated").length;
    const avgResponse = averageResponseMinutes(
      responseTimes,
      convs.map((row) => row.id),
    );
    const pctResolved = convs.length === 0 ? 0 : Math.round((resolved / convs.length) * 100);
    const { statusLabel, statusTone } = classifyAgent(
      pctResolved,
      avgResponse,
      teamAvgResp || 4,
      teamResolvedPct || 40,
    );
    return {
      agent,
      conversations: convs.length,
      resolved,
      escalated,
      qualificationRatePct: pctResolved,
      avgResponseMin: avgResponse,
      avgResponseLabel: formatResponseDuration(avgResponse),
      statusLabel,
      statusTone,
    };
  });
  agentRows.sort((a, b) => b.conversations - a.conversations);

  const filterChips = channel === "All" ? "All Channels" : channel;

  const pdfChannelCards = (["WhatsApp", "Facebook", "Instagram"] as const).map((ch) => {
    const perf = channelPerformance.find((row) => row.channel === ch);
    const convs = convsFiltered.filter((row) => channelLabel(row.channel) === ch);
    const avgMin = averageResponseMinutes(
      responseTimes,
      convs.map((row) => row.id),
    );
    const rgbMap: Record<string, [number, number, number]> = {
      WhatsApp: [37, 211, 102],
      Facebook: [24, 119, 242],
      Instagram: [228, 64, 95],
    };
    return {
      channel: ch,
      dotRgb: rgbMap[ch] ?? [37, 211, 102],
      conversations: perf?.conversations ?? convs.length,
      qualified: perf?.qualified ?? 0,
      qualRatePct: perf?.qualRatePct ?? 0,
      avgResponseLabel: formatResponseDuration(avgMin),
    };
  });

  const dayOrder = [6, 0, 1, 2, 3, 4, 5];
  const peakGrid: number[][] = Array.from({ length: 4 }, () => Array<number>(7).fill(0));
  for (const row of convsFiltered) {
    const d = conversationAt(row);
    const col = dayOrder.indexOf(d.getUTCDay());
    if (col < 0) continue;
    const h = d.getUTCHours();
    let band = -1;
    if (h >= 7 && h < 11) band = 0;
    else if (h >= 11 && h < 14) band = 1;
    else if (h >= 14 && h < 17) band = 2;
    else if (h >= 17 && h < 21) band = 3;
    if (band >= 0) peakGrid[band]![col] = (peakGrid[band]![col] ?? 0) + 1;
  }
  const peakMax = Math.max(1, ...peakGrid.flat());

  const volumeSeries = buildVolumeSeries(ACTIVE_CONVERSATIONS, start, end, channel);

  return {
    filters,
    rangeLabel: formatRangeSubtitle(start, end),
    filterChips,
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
      resolutionRate:
        convsFiltered.length === 0
          ? 0
          : Math.round(
              (convsFiltered.filter((row) => row.status === "resolved" || row.status === "closed")
                .length /
                convsFiltered.length) *
                100,
            ),
    },
    conversationBars,
    conversionLine,
    volumeSeries,
    funnel,
    channelPerformance,
    geographic,
    agentRows,
    pdfChannelCards,
    peakHoursHeatmap: { grid: peakGrid, max: peakMax },
    generatedAt: new Date().toISOString(),
  };
}
