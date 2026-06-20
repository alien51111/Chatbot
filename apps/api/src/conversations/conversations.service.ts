import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { ROLES, QUEUE_NAMES, isSupportAgentRole } from '../common/constants/roles';
import { ConversationAccessService } from '../common/services/conversation-access.service';
import { generateIdempotencyKey } from '../common/helpers/idempotency';
import { Profile } from '../common/types/profile.types';
import { SocketEventsService } from '../socket/socket-events.service';
import { IntegrationsService } from '../modules/v1/integrations/integrations.service';
import { NOTIFICATION_TYPES } from '../common/constants/notification-types';
import { NotificationsService } from '../modules/v1/notifications/notifications.service';
import { LeadsService } from '../leads/leads.service';

const CONVERSATION_SELECT = `
  id, channel, source, customer_name, customer_ref, status, priority, tags,
  issue_type, activity_status, unread_count, is_escalated, escalated_to_id,
  escalated_from_id, assigned_agent_id, last_message_at, last_message_snippet,
  in_trash, needs_ai_review, metadata, created_at, updated_at
`;

function formatConversation(row: Record<string, any>) {
  return {
    id: row.id,
    channel: row.channel,
    source: row.source,
    customerName: row.customer_name,
    customerRef: row.customer_ref,
    status: row.status,
    priority: row.priority,
    tags: row.tags ?? [],
    issueType: row.issue_type,
    activityStatus: row.activity_status,
    unreadCount: row.unread_count,
    isEscalated: row.is_escalated,
    escalatedToId: row.escalated_to_id,
    escalatedFromId: row.escalated_from_id,
    assignedAgentId: row.assigned_agent_id,
    lastMessageAt: row.last_message_at,
    lastMessageSnippet: row.last_message_snippet,
    inTrash: row.in_trash,
    needsAiReview: row.needs_ai_review,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatMessage(row: Record<string, any>) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    metaMessageId: row.meta_message_id,
    channel: row.channel,
    senderType: row.sender_type,
    senderRef: row.sender_ref,
    senderProfileId: row.sender_profile_id,
    contentType: row.content_type,
    body: row.body,
    mediaUrl: row.media_url,
    status: row.status,
    receivedAt: row.received_at,
    sentAt: row.sent_at,
    deliveredAt: row.delivered_at,
    readAt: row.read_at,
    errorMessage: row.error_message,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class ConversationsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly access: ConversationAccessService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    private readonly integrations: IntegrationsService,
    private readonly notifications: NotificationsService,
    private readonly leadsService: LeadsService,
    @InjectQueue(QUEUE_NAMES.OUTBOUND) private readonly outboundQueue: Queue,
  ) {}

  async listConversations(
    profile: Profile,
    query: {
      limit?: number;
      offset?: number;
      search?: string;
      inTrash?: boolean;
      assignedAgentId?: string;
      status?: string;
      channel?: string;
      source?: string;
      includeEscalated?: boolean;
    },
  ) {
    if (profile.role === ROLES.LOAN_OFFICER) {
      throw new ForbiddenException('Loan officers cannot access conversations');
    }

    const limit = Math.min(Math.max(Number(query.limit ?? 50), 1), 100);
    const offset = Math.max(Number(query.offset ?? 0), 0);

    let dbQuery = this.supabase.client
      .from('conversations')
      .select(CONVERSATION_SELECT, { count: 'exact' })
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1);

    if (query.inTrash === true) {
      dbQuery = dbQuery.eq('in_trash', true);
    } else {
      dbQuery = dbQuery.eq('in_trash', false);
    }

    if (isSupportAgentRole(profile.role)) {
      dbQuery = dbQuery.eq('assigned_agent_id', profile.id);
    }

    if (query.includeEscalated) {
      // Customer Support view: native support conversations + AI conversations
      // that were escalated and are awaiting a human reply.
      dbQuery = dbQuery.or('source.eq.support,is_escalated.eq.true');
    } else if (query.source) {
      dbQuery = dbQuery.eq('source', query.source);
    }

    if (query.status) dbQuery = dbQuery.eq('status', query.status);
    if (query.channel) dbQuery = dbQuery.eq('channel', query.channel);
    if (query.assignedAgentId) {
      dbQuery = dbQuery.eq('assigned_agent_id', query.assignedAgentId);
    }
    if (query.search) {
      dbQuery = dbQuery.or(
        `customer_name.ilike.%${query.search}%,customer_ref.ilike.%${query.search}%`,
      );
    }

    const { data, error, count } = await dbQuery;
    if (error) throw error;

    return {
      conversations: (data ?? []).map(formatConversation),
      total: count ?? 0,
      limit,
      offset,
    };
  }

  async getMessages(
    profile: Profile,
    conversationId: string,
    query: Record<string, string>,
  ) {
    await this.access.assertAccess(profile, conversationId);

    const limit = Math.min(Math.max(Number(query.limit ?? 50), 1), 100);
    const offset = Math.max(Number(query.offset ?? 0), 0);

    const { data, error, count } = await this.supabase.client
      .from('messages')
      .select('*', { count: 'exact' })
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    return {
      messages: (data ?? []).map(formatMessage).reverse(),
      total: count ?? 0,
      limit,
      offset,
    };
  }

  async sendMessage(
    profile: Profile,
    conversationId: string,
    body: { text?: string; contentType?: string; mediaUrl?: string; internalOnly?: boolean },
  ) {
    await this.access.assertAccess(profile, conversationId);

    const { data: conversation, error: convError } = await this.supabase.client
      .from('conversations')
      .select('id, channel, customer_ref, company_id, assigned_agent_id, source')
      .eq('id', conversationId)
      .single();

    if (convError || !conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const idempotencyKey = generateIdempotencyKey();
    const text = body.text?.trim() ?? '';
    const mediaUrl = body.mediaUrl?.trim() ?? null;
    if (!text && !mediaUrl) {
      throw new ForbiddenException('Message text or media is required');
    }
    const internalOnly = body.internalOnly === true && profile.role === ROLES.ADMIN;
    const agentDisplayName =
      profile.full_name?.trim() || profile.email?.trim() || 'Agent';
    const messageMetadata: Record<string, unknown> = {
      agentDisplayName,
      assignedAgentIdAtSend: conversation.assigned_agent_id ?? null,
      ...(internalOnly ? { internalOnly: true } : {}),
    };

    const { data: message, error } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        idempotency_key: idempotencyKey,
        channel: conversation.channel,
        sender_type: 'agent',
        sender_profile_id: profile.id,
        content_type: body.contentType ?? 'text',
        body: text || null,
        media_url: mediaUrl,
        status: internalOnly ? 'sent' : 'queued',
        metadata: messageMetadata,
        sent_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error || !message) throw error ?? new Error('Failed to create message');

    const conversationPatch: Record<string, unknown> = {
      last_message_at: message.created_at,
      last_message_snippet: (text || (mediaUrl ? 'Attachment' : '')).slice(0, 120),
      unread_count: 0,
    };

    // First human reply on an AI-handled conversation hands it off to Customer
    // Support: flip the source so it leaves the AI tab and is kept in Support.
    if (!internalOnly && conversation.source === 'ai') {
      conversationPatch.source = 'support';
      conversationPatch.status = 'in_progress';
      conversationPatch.activity_status = 'pending';
      conversationPatch.needs_ai_review = false;
      conversationPatch.is_escalated = false;

      await this.supabase.client
        .from('flow_sessions')
        .update({
          status: 'paused',
          awaiting_input: false,
          updated_at: new Date().toISOString(),
        })
        .eq('conversation_id', conversationId)
        .eq('status', 'active');
    }

    await this.supabase.client
      .from('conversations')
      .update(conversationPatch)
      .eq('id', conversationId);
    if (!internalOnly) {
      const outboundCredentials = await this.integrations.resolveOutboundCredentials(
        conversation.company_id as string | null,
        String(conversation.channel),
      );

      await this.outboundQueue.add('send', {
        messageId: message.id,
        conversationId,
        idempotencyKey,
        channel: conversation.channel,
        recipientRef: conversation.customer_ref,
        text,
        phoneNumberId: outboundCredentials.phoneNumberId,
        accessToken: outboundCredentials.accessToken,
      });
    }

    const formatted = formatMessage(message);
    this.socketEvents.emitToConversation(conversationId, 'message:new', formatted);

    return { message: formatted };
  }

  async updateConversation(
    profile: Profile,
    conversationId: string,
    updates: Record<string, unknown>,
  ) {
    await this.access.assertAccess(profile, conversationId);

    const patch: Record<string, unknown> = {};
    if (updates.status) patch.status = updates.status;
    if (updates.priority) patch.priority = updates.priority;
    if (updates.tags) patch.tags = updates.tags;
    if (updates.issueType) patch.issue_type = updates.issueType;
    if (updates.activityStatus) patch.activity_status = updates.activityStatus;
    if (updates.inTrash !== undefined) patch.in_trash = updates.inTrash;
    if (updates.isEscalated !== undefined) patch.is_escalated = updates.isEscalated;
    if (updates.needsAiReview !== undefined) patch.needs_ai_review = updates.needsAiReview;

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update(patch)
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) throw error ?? new NotFoundException('Conversation not found');

    return { conversation: formatConversation(data) };
  }

  async assignConversation(
    profile: Profile,
    conversationId: string,
    agentId: string,
    options?: { skipAssignNotification?: boolean; statusOverride?: string },
  ) {
    const { data: conversation, error: convError } = await this.supabase.client
      .from('conversations')
      .select('id, company_id, channel, customer_name')
      .eq('id', conversationId)
      .single();

    if (convError || !conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const assignableRoles = new Set<string>([
      ROLES.SUPPORT_AGENT,
      'support',
      'agent',
    ]);

    let agentQuery = this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role, region, is_active, company_id')
      .eq('id', agentId)
      .eq('is_active', true)
      .single();

    const { data: agent, error: agentError } = await agentQuery;

    if (agentError || !agent || !assignableRoles.has(agent.role)) {
      throw new NotFoundException('Team member not found');
    }

    if (conversation.company_id) {
      const { data: membership } = await this.supabase.client
        .from('company_members')
        .select('id')
        .eq('company_id', conversation.company_id)
        .eq('profile_id', agentId)
        .eq('is_active', true)
        .maybeSingle();

      if (!membership) {
        throw new NotFoundException('Team member not found in company');
      }
    }

    await this.supabase.client
      .from('assignments')
      .update({ is_active: false, unassigned_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .eq('is_active', true);

    const { error: assignError } = await this.supabase.client
      .from('assignments')
      .insert({
        conversation_id: conversationId,
        agent_id: agentId,
        assigned_by: profile.id,
        assignment_type: 'manual',
        is_active: true,
      });

    if (assignError) throw assignError;

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({
        assigned_agent_id: agentId,
        status: options?.statusOverride ?? 'in_progress',
      })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) throw error ?? new NotFoundException('Conversation not found');

    await this.socketEvents.joinAgentToConversation(agentId, conversationId);
    this.socketEvents.emitToConversation(conversationId, 'conversation:assigned', {
      conversationId,
      agent: {
        id: agent.id,
        email: agent.email,
        fullName: agent.full_name,
        role: agent.role,
      },
    });

    const companyId = conversation.company_id as string | null;
    const assignerName = profile.full_name?.trim() || profile.email || 'Someone';
    const isSelfAssign = profile.id === agentId;

    if (!isSelfAssign && companyId && !options?.skipAssignNotification) {
      await this.notifications.notifyAssignee(
        companyId,
        agentId,
        NOTIFICATION_TYPES.CONVERSATION_MANUAL_ASSIGNED,
        {
          id: conversationId,
          channel: String(conversation.channel),
          customerName: conversation.customer_name,
          companyId,
        },
        {
          assignedById: profile.id,
          assignedByName: assignerName,
        },
      );
    }

    return { conversation: formatConversation(data) };
  }

  async unassignConversation(profile: Profile, conversationId: string) {
    const { data: conversation, error: convError } = await this.supabase.client
      .from('conversations')
      .select('id, assigned_agent_id')
      .eq('id', conversationId)
      .single();

    if (convError || !conversation) {
      throw new NotFoundException('Conversation not found');
    }

    await this.supabase.client
      .from('assignments')
      .update({ is_active: false, unassigned_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .eq('is_active', true);

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({
        assigned_agent_id: null,
        status: 'open',
      })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) throw error ?? new NotFoundException('Conversation not found');

    this.socketEvents.emitToConversation(conversationId, 'conversation:unassigned', {
      conversationId,
      unassignedBy: profile.id,
    });

    return { conversation: formatConversation(data) };
  }

  async closeConversation(profile: Profile, conversationId: string) {
    await this.access.assertAccess(profile, conversationId);

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({ status: 'closed', activity_status: 'pending' })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) throw error ?? new NotFoundException('Conversation not found');

    this.socketEvents.emitToConversation(conversationId, 'conversation:closed', {
      conversationId,
      closedBy: profile.id,
    });

    return { conversation: formatConversation(data) };
  }

  async reopenConversation(profile: Profile, conversationId: string) {
    await this.access.assertAccess(profile, conversationId);

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({ status: 'open', in_trash: false })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) throw error ?? new NotFoundException('Conversation not found');

    this.socketEvents.emitToConversation(conversationId, 'conversation:reopened', {
      conversationId,
      reopenedBy: profile.id,
    });

    return { conversation: formatConversation(data) };
  }

  async emptyTrash(profile: Profile) {
    if (profile.role !== ROLES.ADMIN) {
      throw new ForbiddenException('Only admins can empty trash');
    }

    let query = this.supabase.client.from('conversations').delete().eq('in_trash', true);
    if (profile.company_id) {
      query = query.eq('company_id', profile.company_id);
    }

    const { error } = await query;
    if (error) throw error;

    return { deleted: true };
  }

  async archiveConversation(profile: Profile, conversationId: string) {
    await this.access.assertAccess(profile, conversationId);

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({ in_trash: true, status: 'closed' })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) throw error ?? new NotFoundException('Conversation not found');

    this.socketEvents.emitToConversation(conversationId, 'conversation:archived', {
      conversationId,
      archivedBy: profile.id,
    });

    return { conversation: formatConversation(data) };
  }

  /**
   * Direct handoff to Customer Support (e.g. automated flows). Skips the AI tab
   * escalated queue and lands in Support immediately.
   */
  async escalateConversation(conversationId: string) {
    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({
        source: 'support',
        is_escalated: true,
        status: 'open',
        activity_status: 'escalated',
        needs_ai_review: false,
      })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) {
      throw error ?? new NotFoundException('Conversation not found');
    }

    return { conversation: formatConversation(data) };
  }

  /**
   * Mark a conversation as escalated while keeping `source = 'ai'` so it stays
   * in the AI tab "Escalated" filter until a human agent replies. Also visible
   * in Customer Support via `includeEscalated`. Optionally auto-assigns a support
   * agent when `skipAutoAssign` is not set.
   */
  async escalateToAwaitingSupport(
    conversationId: string,
    options?: { skipAutoAssign?: boolean },
  ) {
    const { data: existing, error: loadError } = await this.supabase.client
      .from('conversations')
      .select('id, company_id, channel, customer_name')
      .eq('id', conversationId)
      .single();

    if (loadError || !existing) {
      throw loadError ?? new NotFoundException('Conversation not found');
    }

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({
        source: 'ai',
        is_escalated: true,
        status: 'escalated',
        activity_status: 'escalated',
        needs_ai_review: false,
      })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) {
      throw error ?? new NotFoundException('Conversation not found');
    }

    if (!options?.skipAutoAssign) {
      const companyId = (existing.company_id as string | null) ?? null;
      const targetAgentId = await this.pickRandomSupportAgent(companyId);
      if (targetAgentId) {
        const assigned = await this.systemAssignSupportAgent(
          conversationId,
          targetAgentId,
          existing,
          'escalated',
        );
        if (assigned) {
          return { conversation: formatConversation(assigned) };
        }
      }
    }

    return { conversation: formatConversation(data) };
  }

  /**
   * Escalate an AI-handled conversation to Customer Support from the AI review UI.
   *
   * The conversation keeps `source = 'ai'` so it stays visible in the AI tab's
   * "Escalated" filter while it waits for a human reply. It also becomes visible
   * in Customer Support immediately (see `listConversations` + `includeEscalated`).
   * The first human reply flips `source` to `'support'` (see `sendMessage`), which
   * removes it from the AI tab entirely and keeps it in Customer Support.
   */
  async escalateFromAiReview(profile: Profile, conversationId: string, agentId?: string) {
    await this.access.assertAccess(profile, conversationId);

    const { data: conversation } = await this.supabase.client
      .from('conversations')
      .select('id, company_id')
      .eq('id', conversationId)
      .single();

    const result = await this.escalateToAwaitingSupport(conversationId, {
      skipAutoAssign: true,
    });

    const companyId = (conversation?.company_id as string | null) ?? null;
    const targetAgentId = agentId ?? (await this.pickRandomSupportAgent(companyId));

    if (targetAgentId) {
      try {
        return await this.assignConversation(profile, conversationId, targetAgentId, {
          statusOverride: 'escalated',
        });
      } catch {
        // Fall back to an unassigned escalation if the picked agent is invalid.
      }
    }

    return result;
  }

  private async systemAssignSupportAgent(
    conversationId: string,
    agentId: string,
    conversation: { company_id?: string | null; channel?: string; customer_name?: string | null },
    statusOverride = 'escalated',
  ): Promise<Record<string, unknown> | null> {
    const assignableRoles = new Set<string>([ROLES.SUPPORT_AGENT, 'support', 'agent']);

    const { data: agent, error: agentError } = await this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', agentId)
      .eq('is_active', true)
      .single();

    if (agentError || !agent || !assignableRoles.has(agent.role)) {
      return null;
    }

    if (conversation.company_id) {
      const { data: membership } = await this.supabase.client
        .from('company_members')
        .select('id')
        .eq('company_id', conversation.company_id)
        .eq('profile_id', agentId)
        .eq('is_active', true)
        .maybeSingle();

      if (!membership) return null;
    }

    await this.supabase.client
      .from('assignments')
      .update({ is_active: false, unassigned_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .eq('is_active', true);

    const { error: assignError } = await this.supabase.client.from('assignments').insert({
      conversation_id: conversationId,
      agent_id: agentId,
      assignment_type: 'auto',
      is_active: true,
    });

    if (assignError) return null;

    const { data, error } = await this.supabase.client
      .from('conversations')
      .update({
        assigned_agent_id: agentId,
        status: statusOverride,
      })
      .eq('id', conversationId)
      .select(CONVERSATION_SELECT)
      .single();

    if (error || !data) return null;

    await this.socketEvents.joinAgentToConversation(agentId, conversationId);
    this.socketEvents.emitToConversation(conversationId, 'conversation:assigned', {
      conversationId,
      agent: {
        id: agent.id,
        email: agent.email,
        fullName: agent.full_name,
        role: agent.role,
      },
    });

    const companyId = (conversation.company_id as string | null) ?? null;
    if (companyId) {
      await this.notifications.notifyAssignee(
        companyId,
        agentId,
        NOTIFICATION_TYPES.CONVERSATION_ESCALATED,
        {
          id: conversationId,
          channel: String(conversation.channel ?? ''),
          customerName: conversation.customer_name ?? null,
          companyId,
        },
      );
    }

    return data;
  }

  /** Picks a random active support agent in the company for auto-assignment. */
  private async pickRandomSupportAgent(companyId: string | null): Promise<string | null> {
    const assignableRoles = [ROLES.SUPPORT_AGENT, 'support', 'agent'];

    if (companyId) {
      const { data } = await this.supabase.client
        .from('company_members')
        .select('profile_id')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .in('role', assignableRoles);

      const ids = (data ?? []).map((row) => row.profile_id as string).filter(Boolean);
      if (ids.length > 0) {
        return ids[Math.floor(Math.random() * ids.length)] ?? null;
      }
    }

    const { data: profiles } = await this.supabase.client
      .from('profiles')
      .select('id')
      .eq('is_active', true)
      .in('role', assignableRoles);

    const profileIds = (profiles ?? []).map((row) => row.id as string).filter(Boolean);
    if (profileIds.length === 0) return null;
    return profileIds[Math.floor(Math.random() * profileIds.length)] ?? null;
  }

  async transferConversation(
    profile: Profile,
    conversationId: string,
    agentId: string,
    note?: string,
  ) {
    const { data: before } = await this.supabase.client
      .from('conversations')
      .select('id, company_id, channel, customer_name')
      .eq('id', conversationId)
      .single();

    const result = await this.assignConversation(profile, conversationId, agentId, {
      skipAssignNotification: true,
    });

    if (before && profile.id !== agentId) {
      const companyId = before.company_id as string | null;
      if (companyId) {
        await this.notifications.notifyAssignee(
          companyId,
          agentId,
          NOTIFICATION_TYPES.CONVERSATION_TRANSFERRED,
          {
            id: conversationId,
            channel: String(before.channel),
            customerName: before.customer_name,
            companyId,
          },
          {
            assignedById: profile.id,
            assignedByName: profile.full_name?.trim() || profile.email || 'Someone',
          },
        );
      }
    }

    this.socketEvents.emitToConversation(conversationId, 'conversation:transferred', {
      conversationId,
      fromAgentId: profile.id,
      toAgentId: agentId,
      note: note ?? null,
    });

    return result;
  }

  async markQualification(
    profile: Profile,
    conversationId: string,
    qualificationStatus: 'qualified' | 'not_qualified',
  ) {
    await this.access.assertAccess(profile, conversationId);

    const { data: conversation, error } = await this.supabase.client
      .from('conversations')
      .select('id, channel, customer_name, customer_ref, company_id')
      .eq('id', conversationId)
      .single();

    if (error || !conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.leadsService.upsertQualificationFromConversation(
      profile,
      conversation,
      qualificationStatus,
    );
  }
}
