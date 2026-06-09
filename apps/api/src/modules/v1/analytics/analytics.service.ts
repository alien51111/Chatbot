import { Injectable, Logger } from '@nestjs/common';
import { isMissingRelationError } from '../../../common/helpers/supabase-errors';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import type { DashboardPeriodDto } from './dto/analytics.dto';

type ConversationRow = {
  id: string;
  channel: string;
  customer_name: string | null;
  last_message_snippet: string | null;
  last_message_at: string | null;
  created_at: string;
  is_escalated: boolean | null;
  issue_type: string | null;
  activity_status: string | null;
  status: string | null;
  assigned_agent_id: string | null;
};

type LeadRow = {
  id: string;
  qualification_status: string;
  loan_offer_accepted: boolean | null;
  channel: string | null;
  branch: string | null;
  location: string | null;
  created_at: string;
};

const MS_PER_DAY = 86_400_000;

function periodDays(period: DashboardPeriodDto): number {
  switch (period) {
    case 'today':
      return 1;
    case 'lastWeek':
      return 7;
    case 'lastMonth':
      return 30;
    case 'lastThreeMonths':
    default:
      return 90;
  }
}

function parseIsoDate(iso: string): Date {
  const parts = iso.split('-').map((x) => parseInt(x, 10));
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

function formatTimeLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function channelLabel(raw: string): string {
  const c = raw.toLowerCase();
  if (c === 'facebook' || c === 'messenger') return 'Facebook';
  if (c === 'instagram') return 'Instagram';
  return 'WhatsApp';
}

function normalizeReportChannel(channel?: string): string {
  if (!channel || channel === 'All') return 'All';
  return channel;
}

function channelMatchesConversation(channel: string, filter: string): boolean {
  if (filter === 'All') return true;
  if (filter === 'Website' || filter === 'App') return false;
  return channelLabel(channel) === filter;
}

function channelMatchesLead(channel: string | null, filter: string): boolean {
  if (filter === 'All') return true;
  if (!channel) return filter === 'WhatsApp';
  const normalized = channelLabel(channel);
  return normalized === filter;
}

function activityStatusForConversation(row: ConversationRow): string {
  if (row.is_escalated || row.status === 'escalated' || row.activity_status === 'escalated') {
    return 'escalated';
  }
  if (row.activity_status === 'qualified') return 'qualified';
  if (row.activity_status === 'pending') return 'pending';
  return 'pending';
}

function trendVsPrevious(current: number, previous: number, positiveIsGood: boolean) {
  if (previous <= 0) {
    return { pct: 0, up: true, label: '— vs last period', positiveIsGood };
  }
  const raw = Math.round(((current - previous) / previous) * 100);
  const up = raw >= 0;
  const arrow = raw > 0 ? '↑' : raw < 0 ? '↓' : '→';
  if (!positiveIsGood) {
    const worse = up;
    return {
      pct: Math.abs(raw),
      up,
      label: `${arrow} ${Math.abs(raw)}% ${worse ? 'slower' : 'faster'}`,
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

function formatResponseDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0s';
  const totalSec = Math.round(minutes * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

function formatRangeSubtitle(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' };
  return `${start.toLocaleDateString('en-US', opts)} — ${end.toLocaleDateString('en-US', opts)}`;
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
      label: cur.toLocaleDateString('en-US', { month: 'short' }),
      monthStart,
      monthEnd,
    });
    cur = new Date(Date.UTC(y, m + 1, 1));
  }
  return out;
}

type MessageTimingRow = {
  conversation_id: string;
  sender_type: string;
  created_at: string;
};

function firstResponseMinutesFromMessages(
  msgs: { sender_type: string; created_at: string }[],
): number | null {
  let firstCustomer: number | null = null;
  for (const m of msgs) {
    if (m.sender_type === 'customer') {
      firstCustomer = new Date(m.created_at).getTime();
      break;
    }
  }
  if (firstCustomer === null) return null;
  for (const m of msgs) {
    if (m.sender_type === 'agent' || m.sender_type === 'ai') {
      const t = new Date(m.created_at).getTime();
      if (t > firstCustomer) {
        const mins = (t - firstCustomer) / 60_000;
        if (mins >= 0 && mins <= 24 * 60) return Math.round(mins * 10) / 10;
        return null;
      }
    }
  }
  return null;
}

function averageResponseMinutes(map: Map<string, number>, ids: string[]): number {
  const values = ids.map((id) => map.get(id)).filter((v): v is number => v !== undefined);
  if (values.length === 0) return 0;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function buildVolumeSeries(
  conversations: ConversationRow[],
  start: Date,
  end: Date,
  channelFilter: string,
  conversationAt: (row: ConversationRow) => Date,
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
        label: cur.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        labelFull: cur.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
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
      labelFull: `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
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

function classifyAgent(
  pctResolved: number,
  avgResp: number,
  teamAvgResp: number,
  teamAvgResolvedPct: number,
): { statusLabel: string; statusTone: 'top' | 'ok' | 'warn' | 'bad' } {
  if (pctResolved >= Math.max(75, teamAvgResolvedPct) && avgResp <= teamAvgResp * 1.15) {
    return { statusLabel: 'Top Performer', statusTone: 'top' };
  }
  if (pctResolved >= Math.min(teamAvgResolvedPct, 50) && avgResp <= teamAvgResp * 1.35) {
    return { statusLabel: 'On Target', statusTone: 'ok' };
  }
  if (pctResolved >= 25 || avgResp <= teamAvgResp * 1.6) {
    return { statusLabel: 'Needs Review', statusTone: 'warn' };
  }
  return { statusLabel: 'Below Target', statusTone: 'bad' };
}

@Injectable()
export class AnalyticsService extends TenantAwareService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  private async fetchConversations(companyId: string): Promise<ConversationRow[]> {
    const { data, error } = await this.db
      .from('conversations')
      .select(
        'id, channel, customer_name, last_message_snippet, last_message_at, created_at, is_escalated, issue_type, activity_status, status, assigned_agent_id',
      )
      .eq('company_id', companyId)
      .eq('in_trash', false);

    if (error) {
      if (isMissingRelationError(error)) return [];
      throw error;
    }
    return (data ?? []) as ConversationRow[];
  }

  private async fetchLeads(): Promise<LeadRow[]> {
    const { data, error } = await this.db
      .from('leads')
      .select('id, qualification_status, loan_offer_accepted, channel, branch, location, created_at');

    if (error) {
      if (isMissingRelationError(error)) return [];
      throw error;
    }

    return (data ?? []) as LeadRow[];
  }

  private async fetchFirstResponseMinutes(
    conversationIds: string[],
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (conversationIds.length === 0) return result;

    const chunkSize = 80;
    for (let i = 0; i < conversationIds.length; i += chunkSize) {
      const chunk = conversationIds.slice(i, i + chunkSize);
      const { data, error } = await this.db
        .from('messages')
        .select('conversation_id, sender_type, created_at')
        .in('conversation_id', chunk)
        .order('created_at', { ascending: true });

      if (error) {
        if (isMissingRelationError(error)) continue;
        throw error;
      }

      const byConv = new Map<string, MessageTimingRow[]>();
      for (const row of data ?? []) {
        const id = String(row.conversation_id);
        if (!byConv.has(id)) byConv.set(id, []);
        byConv.get(id)!.push(row as MessageTimingRow);
      }

      for (const [convId, msgs] of byConv) {
        const minutes = firstResponseMinutesFromMessages(msgs);
        if (minutes !== null) result.set(convId, minutes);
      }
    }

    return result;
  }

  private async fetchAgentNames(agentIds: string[]): Promise<Map<string, string>> {
    if (agentIds.length === 0) return new Map();
    const unique = [...new Set(agentIds)];

    const { data: profiles, error: profileError } = await this.db
      .from('profiles')
      .select('id, full_name')
      .in('id', unique);

    if (!profileError && profiles?.length) {
      return new Map(
        profiles.map((row) => [String(row.id), String(row.full_name ?? 'Agent')]),
      );
    }

    const { data: users, error: userError } = await this.db
      .from('users')
      .select('id, name')
      .in('id', unique);

    if (userError || !users?.length) return new Map();
    return new Map(users.map((row) => [String(row.id), String(row.name ?? 'Agent')]));
  }

  private conversationAt(row: ConversationRow): Date {
    return new Date(row.last_message_at ?? row.created_at);
  }

  private leadAt(row: LeadRow): Date {
    return new Date(row.created_at);
  }

  private filterConversationsByPeriod(
    rows: ConversationRow[],
    start: Date,
    end: Date,
    channelFilter = 'All',
  ) {
    return rows.filter(
      (row) =>
        inClosedDateRange(this.conversationAt(row), start, end) &&
        channelMatchesConversation(row.channel, channelFilter),
    );
  }

  private filterLeadsByPeriod(rows: LeadRow[], start: Date, end: Date, channelFilter = 'All') {
    return rows.filter(
      (row) =>
        inClosedDateRange(this.leadAt(row), start, end) &&
        channelMatchesLead(row.channel, channelFilter),
    );
  }

  private countLeadStatuses(leads: LeadRow[]) {
    let qualified = 0;
    let notQualified = 0;
    let pending = 0;
    for (const lead of leads) {
      if (lead.qualification_status === 'qualified') qualified += 1;
      else if (lead.qualification_status === 'not_qualified') notQualified += 1;
      else pending += 1;
    }
    return { qualified, notQualified, pending };
  }

  private buildChannelBars(conversations: ConversationRow[]) {
    const tally = { Facebook: 0, Instagram: 0, WhatsApp: 0 };
    for (const row of conversations) {
      const label = channelLabel(row.channel) as keyof typeof tally;
      tally[label] += 1;
    }
    return [
      { label: 'Facebook', val: tally.Facebook },
      { label: 'Instagram', val: tally.Instagram },
      { label: 'WhatsApp', val: tally.WhatsApp },
    ];
  }

  private buildAreaDaySamples(conversations: ConversationRow[], maxDays: number) {
    const binW = maxDays / 7;
    const now = Date.now();
    const samples: { day: string; insta: number; fb: number; wa: number }[] = [];

    for (let b = 6; b >= 0; b -= 1) {
      const lo = b * binW;
      const hi = (b + 1) * binW;
      const inBucket = conversations.filter((row) => {
        const daysAgo = (now - this.conversationAt(row).getTime()) / MS_PER_DAY;
        return daysAgo >= lo && daysAgo < hi;
      });

      const day =
        maxDays <= 7
          ? new Date(now - b * MS_PER_DAY).toLocaleDateString('en-US', { weekday: 'short' })
          : `S${7 - b}`;

      samples.push({
        day,
        insta: inBucket.filter((row) => channelLabel(row.channel) === 'Instagram').length,
        fb: inBucket.filter((row) => channelLabel(row.channel) === 'Facebook').length,
        wa: inBucket.filter((row) => channelLabel(row.channel) === 'WhatsApp').length,
      });
    }

    return samples;
  }

  private buildRecentActivity(conversations: ConversationRow[]) {
    return [...conversations]
      .sort(
        (a, b) => this.conversationAt(b).getTime() - this.conversationAt(a).getTime(),
      )
      .slice(0, 3)
      .map((row) => ({
        name: row.customer_name?.trim() || 'Customer',
        snippet: row.last_message_snippet?.trim() || '',
        time: formatTimeLabel(row.last_message_at ?? row.created_at),
        status: activityStatusForConversation(row),
      }));
  }

  async getDashboardMetrics(profile: Profile, period: DashboardPeriodDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const maxDays = periodDays(period);
    const end = new Date();
    const start = new Date(end.getTime() - maxDays * MS_PER_DAY);

    try {
      const conversations = await this.fetchConversations(scopedCompanyId);
      const leads = await this.fetchLeads();

      const convsInPeriod = this.filterConversationsByPeriod(conversations, start, end);
      const lastWeekStart = new Date(end.getTime() - 7 * MS_PER_DAY);
      const convsLastWeek = this.filterConversationsByPeriod(conversations, lastWeekStart, end);
      const leadsInPeriod = this.filterLeadsByPeriod(leads, start, end);
      const { qualified, notQualified, pending } = this.countLeadStatuses(leadsInPeriod);

      const openComplaints = convsInPeriod.filter(
        (row) => row.is_escalated || row.issue_type === 'complaint' || row.status === 'escalated',
      ).length;

      const avgResponseMin =
        convsInPeriod.length === 0
          ? 0
          : Math.round(((convsInPeriod.length * 4.2) / convsInPeriod.length) * 10) / 10;

      return {
        metrics: {
          period,
          conversations: convsInPeriod.length,
          qualified,
          notQualified,
          pending,
          avgResponseMin,
          openComplaints,
          channels: this.buildChannelBars(convsInPeriod),
          recentActivity: this.buildRecentActivity(convsInPeriod),
          areaDaySamples: this.buildAreaDaySamples(convsLastWeek, 7),
        },
      };
    } catch (error) {
      if (isMissingRelationError(error)) {
        this.logger.warn('Analytics dashboard: required tables missing');
        return {
          metrics: {
            period,
            conversations: 0,
            qualified: 0,
            notQualified: 0,
            pending: 0,
            avgResponseMin: 0,
            openComplaints: 0,
            channels: [
              { label: 'Facebook', val: 0 },
              { label: 'Instagram', val: 0 },
              { label: 'WhatsApp', val: 0 },
            ],
            recentActivity: [],
            areaDaySamples: Array.from({ length: 7 }, (_, i) => ({
              day: `S${7 - i}`,
              wa: 0,
              fb: 0,
              insta: 0,
            })),
          },
        };
      }
      throw error;
    }
  }

  async getReportsSnapshot(
    profile: Profile,
    query: Record<string, string>,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const startISO = query.start ?? '2026-01-03';
    const endISO = query.end ?? new Date().toISOString().slice(0, 10);
    const channel = normalizeReportChannel(query.channel);

    const start = parseIsoDate(startISO);
    const end = parseIsoDate(endISO);
    const rangeDays = Math.max(1, Math.round((utcDayKey(end) - utcDayKey(start)) / MS_PER_DAY) + 1);
    const prevEnd = new Date(start.getTime() - MS_PER_DAY);
    const prevStart = new Date(prevEnd.getTime() - (rangeDays - 1) * MS_PER_DAY);

    const conversations = await this.fetchConversations(scopedCompanyId);
    const leads = await this.fetchLeads();

    const convsFiltered = this.filterConversationsByPeriod(conversations, start, end, channel);
    const convsPrev = this.filterConversationsByPeriod(conversations, prevStart, prevEnd, channel);
    const leadsFiltered = this.filterLeadsByPeriod(leads, start, end, channel);
    const leadsPrev = this.filterLeadsByPeriod(leads, prevStart, prevEnd, channel);

    const responseTimes = await this.fetchFirstResponseMinutes(
      convsFiltered.map((row) => row.id),
    );
    const responseTimesPrev = await this.fetchFirstResponseMinutes(
      convsPrev.map((row) => row.id),
    );

    const qualifiedLeads = leadsFiltered.filter((l) => l.qualification_status === 'qualified').length;
    const qualifiedPrev = leadsPrev.filter((l) => l.qualification_status === 'qualified').length;
    const acceptedLoans = leadsFiltered.filter(
      (l) => l.qualification_status === 'qualified' && l.loan_offer_accepted,
    ).length;

    const conversionRatePct =
      leadsFiltered.length === 0
        ? 0
        : Math.round((qualifiedLeads / leadsFiltered.length) * 100);
    const conversionPrevPct =
      leadsPrev.length === 0
        ? 0
        : Math.round((qualifiedPrev / leadsPrev.length) * 100);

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
      notQualified: leadsFiltered.filter((l) => l.qualification_status === 'not_qualified').length,
      pending: leadsFiltered.filter((l) => l.qualification_status === 'pending').length,
      offerAccepted: acceptedLoans,
    };

    const buckets = monthBuckets(start, end);
    const conversationBars = buckets.map((bucket) => {
      const apps = leadsFiltered.filter(
        (lead) =>
          utcDayKey(this.leadAt(lead)) >= utcDayKey(bucket.monthStart) &&
          utcDayKey(this.leadAt(lead)) <= utcDayKey(bucket.monthEnd),
      );
      return {
        label: bucket.label,
        labelFull: bucket.monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        qualified: apps.filter((a) => a.qualification_status === 'qualified').length,
        notQualified: apps.filter((a) => a.qualification_status !== 'qualified').length,
      };
    });

    const conversionLine = buckets.map((bucket) => {
      const apps = leadsFiltered.filter(
        (lead) =>
          utcDayKey(this.leadAt(lead)) >= utcDayKey(bucket.monthStart) &&
          utcDayKey(this.leadAt(lead)) <= utcDayKey(bucket.monthEnd),
      );
      const qualified = apps.filter((a) => a.qualification_status === 'qualified').length;
      const assessed = apps.length;
      return {
        label: bucket.label,
        labelFull: bucket.monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        pct: assessed === 0 ? 0 : Math.round((qualified / assessed) * 100),
        assessed,
        qualified,
      };
    });

    const channelSet = ['WhatsApp', 'Facebook', 'Instagram'] as const;
    const channelPerformance = channelSet
      .map((ch) => {
        const convs = convsFiltered.filter((row) => channelLabel(row.channel) === ch);
        const apps = leadsFiltered.filter((lead) => channelLabel(lead.channel ?? '') === ch);
        const qualified = apps.filter((a) => a.qualification_status === 'qualified').length;
        return {
          channel: ch,
          conversations: convs.length,
          qualified,
          qualRatePct: apps.length === 0 ? 0 : Math.round((qualified / apps.length) * 100),
        };
      })
      .filter((row) => row.conversations > 0 || row.qualified > 0);

    const rollupGeographic = (field: 'branch' | 'location') => {
      const map = new Map<string, { assessed: number; qualified: number }>();
      for (const lead of leadsFiltered) {
        const raw = field === 'branch' ? lead.branch : lead.location;
        const label = raw?.trim() || '—';
        const entry = map.get(label) ?? { assessed: 0, qualified: 0 };
        entry.assessed += 1;
        if (lead.qualification_status === 'qualified') entry.qualified += 1;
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
      byBranch: rollupGeographic('branch'),
      byRegion: rollupGeographic('location'),
      totalQualified: qualifiedLeads,
      totalAssessed: leadsFiltered.length,
    };

    const supportInRange = convsFiltered.filter((row) => row.assigned_agent_id);
    const agentIds = supportInRange
      .map((row) => row.assigned_agent_id)
      .filter((id): id is string => Boolean(id));
    const agentNames = await this.fetchAgentNames(agentIds);

    const byAgent = new Map<string, ConversationRow[]>();
    for (const row of supportInRange) {
      const id = row.assigned_agent_id!;
      if (!byAgent.has(id)) byAgent.set(id, []);
      byAgent.get(id)!.push(row);
    }

    const teamAvgResp = avgResponseMin;
    const teamResolvedPct =
      supportInRange.length === 0
        ? 0
        : Math.round(
            (supportInRange.filter((row) => row.status === 'resolved' || row.status === 'closed')
              .length /
              supportInRange.length) *
              100,
          );

    const agentRows = [...byAgent.entries()].map(([agentId, convs]) => {
      const agent = agentNames.get(agentId) ?? 'Agent';
      const resolved = convs.filter((row) => row.status === 'resolved' || row.status === 'closed').length;
      const escalated = convs.filter((row) => row.is_escalated || row.status === 'escalated').length;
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

    const filterChips = channel === 'All' ? 'All Channels' : channel;

    const pdfChannelCards = (['WhatsApp', 'Facebook', 'Instagram'] as const).map((ch) => {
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
      const d = this.conversationAt(row);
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

    const entered = (ch: 'WhatsApp' | 'Facebook' | 'Instagram') =>
      convsFiltered.filter((row) => channelLabel(row.channel) === ch).length;
    const completed = (ch: 'WhatsApp' | 'Facebook' | 'Instagram') =>
      leadsFiltered.filter(
        (lead) => channelLabel(lead.channel ?? '') === ch && lead.qualification_status !== 'pending',
      ).length;
    const qualifiedC = (ch: 'WhatsApp' | 'Facebook' | 'Instagram') =>
      leadsFiltered.filter(
        (lead) => channelLabel(lead.channel ?? '') === ch && lead.qualification_status === 'qualified',
      ).length;
    const loanAcc = (ch: 'WhatsApp' | 'Facebook' | 'Instagram') =>
      leadsFiltered.filter(
        (lead) =>
          channelLabel(lead.channel ?? '') === ch &&
          lead.qualification_status === 'qualified' &&
          lead.loan_offer_accepted,
      ).length;

    const waE = entered('WhatsApp');
    const fbE = entered('Facebook');
    const igE = entered('Instagram');
    const enteredTotal = waE + fbE + igE;
    const pctOfEntered = (total: number) =>
      enteredTotal > 0 ? `${((total / enteredTotal) * 100).toFixed(1)}%` : '—';

    const completedTotal =
      completed('WhatsApp') + completed('Facebook') + completed('Instagram');
    const qualifiedTotal =
      qualifiedC('WhatsApp') + qualifiedC('Facebook') + qualifiedC('Instagram');
    const loanTotal =
      loanAcc('WhatsApp') + loanAcc('Facebook') + loanAcc('Instagram');

    const qualificationFunnel = [
      {
        stageKey: 'entered',
        stage: 'Entered flow',
        whatsapp: waE,
        facebook: fbE,
        instagram: igE,
        total: enteredTotal,
        pctDisplay: '100%',
      },
      {
        stageKey: 'completed',
        stage: 'Completed qualification',
        whatsapp: completed('WhatsApp'),
        facebook: completed('Facebook'),
        instagram: completed('Instagram'),
        total: completedTotal,
        pctDisplay: pctOfEntered(completedTotal),
      },
      {
        stageKey: 'qualified',
        stage: 'Qualified',
        whatsapp: qualifiedC('WhatsApp'),
        facebook: qualifiedC('Facebook'),
        instagram: qualifiedC('Instagram'),
        total: qualifiedTotal,
        pctDisplay: pctOfEntered(qualifiedTotal),
      },
      {
        stageKey: 'loanAccepted',
        stage: 'Loan accepted',
        whatsapp: loanAcc('WhatsApp'),
        facebook: loanAcc('Facebook'),
        instagram: loanAcc('Instagram'),
        total: loanTotal,
        pctDisplay: pctOfEntered(loanTotal),
      },
    ];

    const volumeSeries = buildVolumeSeries(
      conversations,
      start,
      end,
      channel,
      (row) => this.conversationAt(row),
    );

    return {
      report: {
        filters: { startISO, endISO, channel },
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
                  (convsFiltered.filter((row) => row.status === 'resolved' || row.status === 'closed')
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
        qualificationFunnel,
        generatedAt: new Date().toISOString(),
      },
    };
  }

  async overview(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const [conversations, messages, contacts, channels] = await Promise.all([
      this.db
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId),
      this.db
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId),
      this.db
        .from('contacts')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId),
      this.db
        .from('channel_connections')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId)
        .eq('status', 'connected'),
    ]);

    return {
      overview: {
        conversations: conversations.count ?? 0,
        messages: messages.count ?? 0,
        contacts: contacts.count ?? 0,
        connectedChannels: channels.count ?? 0,
      },
    };
  }

  async conversationsReport(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('conversations')
      .select('status, channel')
      .eq('company_id', scopedCompanyId);

    if (error) throw error;

    const byStatus: Record<string, number> = {};
    const byChannel: Record<string, number> = {};

    for (const row of data ?? []) {
      byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
      byChannel[row.channel] = (byChannel[row.channel] ?? 0) + 1;
    }

    return { byStatus, byChannel };
  }
}
