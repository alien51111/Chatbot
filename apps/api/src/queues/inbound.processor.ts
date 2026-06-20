import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DelayedError, Job } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../config/supabase.service';
import { NOTIFICATION_TYPES } from '../common/constants/notification-types';
import { QUEUE_NAMES, ROLES } from '../common/constants/roles';
import { SocketEventsService } from '../socket/socket-events.service';
import { FlowRouterService } from '../modules/v1/automation/engine/flow-router.service';
import { extractInboundFlowInput } from '../common/helpers/extract-inbound-flow-input';
import { loadWorkspaceContext } from '../common/helpers/workspace-context';
import {
  ConversationNotificationContext,
  NotificationsService,
} from '../modules/v1/notifications/notifications.service';
import { RedisLockService } from './redis-lock.service';

type InboundJob = Job<{
  messageId: string;
  customerName?: string;
  isNewConversation?: boolean;
}>;

const LOCK_DELAY_MS = 1500;
const LOCK_TTL_SECONDS = 30;

@Processor(QUEUE_NAMES.INBOUND)
export class InboundProcessor extends WorkerHost {
  private readonly logger = new Logger(InboundProcessor.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    private readonly flowRouter: FlowRouterService,
    private readonly notifications: NotificationsService,
    private readonly lock: RedisLockService,
    @InjectQueue(QUEUE_NAMES.AI) private readonly aiQueue: Queue,
  ) {
    super();
  }

  async process(job: InboundJob, token?: string) {
    const workersEnabled = this.config.get('WORKERS_ENABLED', 'true') !== 'false';
    if (!workersEnabled) {
      this.logger.warn('Workers disabled — skipping inbound job');
      return { skipped: true };
    }

    const { messageId } = job.data;
    const { data: messageRow, error } = await this.supabase.client
      .from('messages')
      .select('*, conversations(*)')
      .eq('id', messageId)
      .single();

    if (error || !messageRow) {
      throw new Error(`Inbound message not found: ${messageId}`);
    }

    // Serialize inbound processing per conversation so a burst of messages
    // from one customer can't race (answer bleed, double session creation).
    const conversationId = String(messageRow.conversation_id);
    const lockKey = `inbound:conversation:${conversationId}`;
    const lockToken = String(job.id ?? randomUUID());
    const acquired = await this.lock.acquire(lockKey, lockToken, LOCK_TTL_SECONDS);

    if (!acquired) {
      this.logger.debug(
        { conversationId, messageId },
        'Conversation busy — delaying inbound job',
      );
      await job.moveToDelayed(Date.now() + LOCK_DELAY_MS, token);
      throw new DelayedError();
    }

    try {
      return await this.handleInboundMessage(job, messageRow);
    } finally {
      await this.lock.release(lockKey, lockToken);
    }
  }

  private async handleInboundMessage(job: InboundJob, messageRow: Record<string, any>) {
    const { messageId, isNewConversation = false } = job.data;

    if (messageRow.status !== 'raw' && messageRow.status !== 'processing') {
      return { skipped: true, reason: 'already_processed' };
    }

    await this.supabase.client
      .from('messages')
      .update({ status: 'processing' })
      .eq('id', messageId);

    const conversation = messageRow.conversations;
    if (!conversation) {
      throw new Error(`Conversation missing for message ${messageId}`);
    }

    const customerName =
      job.data.customerName ?? (conversation.customer_name as string | null) ?? null;

    if (customerName && !conversation.customer_name) {
      await this.supabase.client
        .from('conversations')
        .update({ customer_name: customerName })
        .eq('id', conversation.id);
    }

    const companyId = (conversation.company_id as string | null) ?? null;
    const workspace = await loadWorkspaceContext(this.supabase, companyId);
    const agentsAvailable = workspace?.isOpen ?? true;

    const convContext: ConversationNotificationContext = {
      id: String(conversation.id),
      channel: String(conversation.channel),
      customerName: customerName ?? conversation.customer_name,
      companyId,
    };

    let assignedAgent: Record<string, unknown> | null = null;
    const hadAssignee = Boolean(conversation.assigned_agent_id);

    if (!conversation.assigned_agent_id && agentsAvailable) {
      assignedAgent = await this.autoAssignAgent(conversation.id, companyId);
    }

    if (isNewConversation) {
      await this.notifications.notifyAdminsNewConversation(companyId, convContext);
    }

    const assigneeId = assignedAgent
      ? String(assignedAgent.id)
      : (conversation.assigned_agent_id as string | null);

    if (assignedAgent) {
      await this.notifications.notifyAssignee(
        companyId ?? '',
        String(assignedAgent.id),
        NOTIFICATION_TYPES.CONVERSATION_AUTO_ASSIGNED,
        convContext,
      );
    } else if (
      messageRow.sender_type === 'customer' &&
      hadAssignee &&
      conversation.assigned_agent_id
    ) {
      await this.notifications.notifyAssignee(
        companyId ?? '',
        String(conversation.assigned_agent_id),
        NOTIFICATION_TYPES.CONVERSATION_CUSTOMER_MESSAGE,
        convContext,
      );
    }

    const snippet = (messageRow.body ?? '').slice(0, 120);
    await this.supabase.client
      .from('conversations')
      .update({
        last_message_at: messageRow.received_at ?? messageRow.created_at,
        last_message_snippet: snippet,
        unread_count: (conversation.unread_count ?? 0) + 1,
      })
      .eq('id', conversation.id);

    const { data: processedMessage } = await this.supabase.client
      .from('messages')
      .update({ status: 'delivered' })
      .eq('id', messageId)
      .select('*')
      .single();

    const payload = {
      id: processedMessage?.id ?? messageId,
      conversationId: conversation.id,
      body: messageRow.body,
      senderType: messageRow.sender_type,
      contentType: messageRow.content_type,
      status: processedMessage?.status ?? 'delivered',
      createdAt: messageRow.created_at,
    };

    this.socketEvents.emitToConversation(conversation.id, 'message:new', payload);

    let flowHandled = false;
    if (messageRow.sender_type === 'customer') {
      try {
        const flowInput = extractInboundFlowInput({
          body: messageRow.body,
          metadata: messageRow.metadata as Record<string, unknown> | null,
          channel: conversation.channel as string,
        });
        const flowResult = await this.flowRouter.handleInbound({
          conversation,
          messageBody: flowInput.text,
          buttonId: flowInput.buttonId,
          choiceId: flowInput.choiceId,
        });
        flowHandled = flowResult.handled;
      } catch (flowError) {
        const message = flowError instanceof Error ? flowError.message : String(flowError);
        this.logger.warn({ conversationId: conversation.id, err: message }, 'Flow routing failed');
      }
    }

    if (assignedAgent) {
      await this.socketEvents.joinAgentToConversation(
        String(assignedAgent.id),
        conversation.id,
      );
      this.socketEvents.emitToConversation(conversation.id, 'conversation:assigned', {
        conversationId: conversation.id,
        agent: assignedAgent,
      });
    }

    const hasContent = (messageRow.body ?? '').trim().length > 0;

    if (!flowHandled && hasContent) {
      await this.aiQueue.add('process', {
        conversationId: conversation.id,
        messageId,
      });
    } else if (!flowHandled) {
      this.logger.debug(
        { conversationId: conversation.id, messageId },
        'Empty inbound message — skipping AI enqueue',
      );
    }

    return {
      conversationId: conversation.id,
      messageId,
      flowHandled,
      assigneeId,
    };
  }

  private async autoAssignAgent(conversationId: string, companyId: string | null) {
    let profileIds: string[] = [];

    if (companyId) {
      const { data: members } = await this.supabase.client
        .from('company_members')
        .select('profile_id')
        .eq('company_id', companyId)
        .eq('is_active', true);

      profileIds = (members ?? []).map((row) => row.profile_id as string);
    }

    let query = this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role')
      .in('role', [ROLES.SUPPORT_AGENT, 'support', 'agent'])
      .eq('is_active', true)
      .limit(20);

    if (profileIds.length > 0) {
      query = query.in('id', profileIds);
    }

    const { data: agents } = await query;

    if (!agents?.length) return null;

    const agent = agents[Math.floor(Math.random() * agents.length)]!;

    await this.supabase.client.from('assignments').insert({
      conversation_id: conversationId,
      agent_id: agent.id,
      assignment_type: 'auto',
      is_active: true,
    });

    await this.supabase.client
      .from('conversations')
      .update({
        assigned_agent_id: agent.id,
        status: 'in_progress',
      })
      .eq('id', conversationId);

    return {
      id: agent.id,
      email: agent.email,
      fullName: agent.full_name,
      role: agent.role,
    };
  }
}
