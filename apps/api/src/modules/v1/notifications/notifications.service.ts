import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { REALTIME_EVENTS } from '../../../common/constants/platform';
import { NOTIFICATION_TYPES } from '../../../common/constants/notification-types';
import { ROLES, UserRole } from '../../../common/constants/roles';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';
import { SocketEventsService } from '../../../socket/socket-events.service';

const NOTIFICATION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export type NotificationPayload = {
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
};

export type ConversationNotificationContext = {
  id: string;
  channel: string;
  customerName?: string | null;
  companyId?: string | null;
};

function notificationCutoffIso(): string {
  return new Date(Date.now() - NOTIFICATION_RETENTION_MS).toISOString();
}

function formatNotification(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    profileId: row.profile_id,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: row.metadata ?? {},
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

function formatChannelLabel(channel: string): string {
  const normalized = channel.toLowerCase();
  if (normalized === 'whatsapp') return 'WhatsApp';
  if (normalized === 'facebook') return 'Facebook';
  if (normalized === 'instagram') return 'Instagram';
  if (normalized === 'website') return 'Website';
  return channel.charAt(0).toUpperCase() + channel.slice(1);
}

function conversationMetadata(
  conversation: ConversationNotificationContext,
  extras?: Record<string, unknown>,
): Record<string, unknown> {
  return {
    conversationId: conversation.id,
    channel: conversation.channel,
    customerName: conversation.customerName ?? null,
    ...extras,
  };
}

@Injectable()
export class NotificationsService extends TenantAwareService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly socketEvents: SocketEventsService,
  ) {
    super(supabase, tenantScope);
  }

  async purgeExpired(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const cutoff = notificationCutoffIso();

    const { error } = await this.db
      .from('notifications')
      .delete()
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .lt('created_at', cutoff);

    if (error) throw error;
  }

  async list(profile: Profile, query: PaginationQueryDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const cutoff = notificationCutoffIso();

    await this.purgeExpired(profile, companyId);

    const { data, error } = await this.db
      .from('notifications')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .gte('created_at', cutoff)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return { notifications: (data ?? []).map(formatNotification), limit, offset };
  }

  async markAllRead(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const now = new Date().toISOString();

    const { error } = await this.db
      .from('notifications')
      .update({ read_at: now })
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .is('read_at', null);

    if (error) throw error;
    return { updated: true };
  }

  async markRead(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .select('*')
      .single();

    if (error) throw error;
    return { notification: data ? formatNotification(data) : null };
  }

  async createForProfile(
    companyId: string,
    profileId: string,
    payload: NotificationPayload,
  ) {
    const { data, error } = await this.db
      .from('notifications')
      .insert({
        company_id: companyId,
        profile_id: profileId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        metadata: payload.metadata ?? {},
      })
      .select('*')
      .single();

    if (error) {
      this.logger.warn({ err: error.message, profileId, type: payload.type }, 'Failed to create notification');
      return null;
    }

    const notification = formatNotification(data);
    this.socketEvents.emitToAgent(profileId, REALTIME_EVENTS.NOTIFICATION_NEW, notification);
    return notification;
  }

  async notifyProfile(companyId: string, profileId: string, payload: NotificationPayload) {
    if (!companyId || !profileId) return null;
    return this.createForProfile(companyId, profileId, payload);
  }

  async notifyProfiles(companyId: string, profileIds: string[], payload: NotificationPayload) {
    const uniqueIds = [...new Set(profileIds.filter(Boolean))];
    const results = await Promise.all(
      uniqueIds.map((profileId) => this.createForProfile(companyId, profileId, payload)),
    );
    return results.filter(Boolean);
  }

  async resolveProfileIdsByRoles(
    companyId: string,
    roles: UserRole[],
    filter?: { region?: string | null },
  ): Promise<string[]> {
    if (!companyId || roles.length === 0) return [];

    const { data: members, error: membersError } = await this.db
      .from('company_members')
      .select('profile_id')
      .eq('company_id', companyId)
      .eq('is_active', true);

    if (membersError || !members?.length) return [];

    const memberIds = members.map((row) => row.profile_id as string);

    let query = this.db
      .from('profiles')
      .select('id, role, region')
      .in('id', memberIds)
      .in('role', roles)
      .eq('is_active', true);

    if (filter?.region) {
      query = query.eq('region', filter.region);
    }

    const { data: profiles, error } = await query;
    if (error || !profiles?.length) return [];

    return profiles.map((row) => row.id as string);
  }

  async notifyByRoles(
    companyId: string,
    roles: UserRole[],
    payload: NotificationPayload,
    filter?: { region?: string | null },
  ) {
    const profileIds = await this.resolveProfileIdsByRoles(companyId, roles, filter);
    return this.notifyProfiles(companyId, profileIds, payload);
  }

  async notifyAssignee(
    companyId: string,
    agentId: string | null | undefined,
    type: string,
    conversation: ConversationNotificationContext,
    extras?: { title?: string; body?: string; assignedById?: string; assignedByName?: string },
  ) {
    if (!companyId || !agentId) return null;

    const customerName = conversation.customerName?.trim() || 'Customer';
    const channelLabel = formatChannelLabel(conversation.channel);

    let title = extras?.title;
    let body = extras?.body;

    if (!title || !body) {
      switch (type) {
        case NOTIFICATION_TYPES.CONVERSATION_AUTO_ASSIGNED:
          title = 'New conversation assigned to you';
          body = `${customerName} on ${channelLabel}`;
          break;
        case NOTIFICATION_TYPES.CONVERSATION_MANUAL_ASSIGNED:
          title = `${extras?.assignedByName ?? 'Someone'} assigned a conversation to you`;
          body = `${customerName} on ${channelLabel}`;
          break;
        case NOTIFICATION_TYPES.CONVERSATION_TRANSFERRED:
          title = `${extras?.assignedByName ?? 'Someone'} transferred a conversation to you`;
          body = `${customerName} on ${channelLabel}`;
          break;
        case NOTIFICATION_TYPES.CONVERSATION_CUSTOMER_MESSAGE:
          title = `New message from ${customerName}`;
          body = conversation.channel ? `On ${channelLabel}` : 'Open the conversation to reply';
          break;
        case NOTIFICATION_TYPES.CONVERSATION_ESCALATED:
          title = `Escalation: ${customerName} requested a human`;
          body = `Conversation on ${channelLabel} needs attention`;
          break;
        case NOTIFICATION_TYPES.CONVERSATION_AI_REVIEW:
          title = `AI draft needs review — ${customerName}`;
          body = `Review the suggested reply on ${channelLabel}`;
          break;
        default:
          title = title ?? 'Conversation update';
          body = body ?? customerName;
      }
    }

    return this.notifyProfile(companyId, agentId, {
      type,
      title,
      body,
      metadata: conversationMetadata(conversation, {
        assignedById: extras?.assignedById ?? null,
        assignedByName: extras?.assignedByName ?? null,
      }),
    });
  }

  async notifyAdminsNewConversation(
    companyId: string | null | undefined,
    conversation: ConversationNotificationContext,
  ) {
    if (!companyId) return [];

    const customerName = conversation.customerName?.trim() || 'Customer';
    const channelLabel = formatChannelLabel(conversation.channel);

    return this.notifyByRoles(companyId, [ROLES.ADMIN], {
      type: NOTIFICATION_TYPES.CONVERSATION_CREATED,
      title: `New conversation on ${channelLabel}`,
      body: `${customerName} started a conversation`,
      metadata: conversationMetadata(conversation),
    });
  }

  async notifyLoanOfficersForLead(
    companyId: string | null | undefined,
    payload: {
      type: string;
      fullName: string;
      leadId: string;
      conversationId?: string | null;
      channel?: string | null;
      region?: string | null;
      qualificationStatus?: string;
    },
  ) {
    if (!companyId) return [];

    const name = payload.fullName.trim() || 'Applicant';
    let title: string;
    let body: string;

    switch (payload.type) {
      case NOTIFICATION_TYPES.LEAD_QUALIFIED:
        title = `${name} qualified for a loan`;
        body = payload.region ? `Region: ${payload.region}` : 'View qualification details';
        break;
      case NOTIFICATION_TYPES.LEAD_NOT_QUALIFIED:
        title = `${name} did not qualify`;
        body = payload.region ? `Region: ${payload.region}` : 'View qualification details';
        break;
      case NOTIFICATION_TYPES.LEAD_NEW:
      default:
        title = `New qualification lead — ${name}`;
        body = payload.channel
          ? `Via ${formatChannelLabel(payload.channel)}`
          : 'A new applicant completed the flow';
    }

    return this.notifyByRoles(
      companyId,
      [ROLES.LOAN_OFFICER],
      {
        type: payload.type,
        title,
        body,
        metadata: {
          leadId: payload.leadId,
          conversationId: payload.conversationId ?? null,
          channel: payload.channel ?? null,
          region: payload.region ?? null,
          qualificationStatus: payload.qualificationStatus ?? null,
        },
      },
      payload.region ? { region: payload.region } : undefined,
    );
  }
}
