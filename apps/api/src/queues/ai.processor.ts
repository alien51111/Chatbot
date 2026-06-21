import { Processor, WorkerHost } from '@nestjs/bullmq';
import { BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { DelayedError, Job, Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { ConversationsService } from '../conversations/conversations.service';
import { SocketEventsService } from '../socket/socket-events.service';
import {
  AiGenerationService,
  ESCALATION_SUGGESTION,
} from '../modules/v1/ai/ai-generation.service';
import { GeminiApiError, isRetryableGeminiError } from '../modules/v1/ai/gemini.util';
import { NOTIFICATION_TYPES } from '../common/constants/notification-types';
import { IntegrationsService } from '../modules/v1/integrations/integrations.service';
import { NotificationsService } from '../modules/v1/notifications/notifications.service';
import { loadWorkspaceContext } from '../common/helpers/workspace-context';
import { RedisLockService } from './redis-lock.service';
import { AlertsService } from '../common/alerts/alerts.service';
import {
  AI_WORKER_CONCURRENCY,
  conversationLockTtlSeconds,
  WORKER_DRAIN_DELAY,
  WORKER_STALLED_INTERVAL,
} from './worker-config.util';

type AiJob = Job<{ conversationId: string; messageId: string }>;

const AI_LOCK_DELAY_MS = 1500;

const GEMINI_FALLBACK_MESSAGE =
  'عذراً، أواجه مشكلة في الرد الآن — سيتابع معك أحد أفراد فريقنا قريباً. / Sorry, I’m having trouble responding right now — someone from our team will follow up shortly.';

const ESCALATION_KEYWORDS = [
  'talk to someone',
  'talk to agent',
  'human',
  'real person',
  'support',
  'representative',
  'help me please',
  'not helpful',
  'speak to someone',
  'أريد أتكلم مع شخص',
  'وصلني على موظف',
  'أريد موظف',
  'تكلم معي انسان',
  'مو مفيد',
  'ما ساعدتني',
  'أريد دعم',
  'كلمني شخص',
  'محتاج مساعدة بشرية',
  'ابي اتكلم مع احد',
  'وين الدعم',
];

const HANDOFF_MESSAGE =
  'جاري تحويلك إلى موظف الدعم، يرجى الانتظار. / Connecting you to a support agent now. Please hold on.';

function buildOutsideHoursMessage(nextOpenLabel: string): string {
  return `شكراً لتواصلكم. نحن حالياً خارج ساعات العمل وسنعود إليكم ${nextOpenLabel}. / Thank you for reaching out. We're currently closed and will get back to you ${nextOpenLabel}.`;
}

function containsKeyword(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((keyword) => {
    if (/[\u0600-\u06FF]/.test(keyword)) return text.includes(keyword);
    return lower.includes(keyword.toLowerCase());
  });
}

// Higher concurrency is safe here because the per-conversation Redis mutex
// (ai:conversation:*) still serializes Gemini work for the same thread.
@Processor(QUEUE_NAMES.AI, {
  concurrency: AI_WORKER_CONCURRENCY,
  drainDelay: WORKER_DRAIN_DELAY,
  stalledInterval: WORKER_STALLED_INTERVAL,
})
export class AiProcessor extends WorkerHost {
  private readonly logger = new Logger(AiProcessor.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    private readonly conversations: ConversationsService,
    private readonly aiGeneration: AiGenerationService,
    private readonly integrations: IntegrationsService,
    private readonly notifications: NotificationsService,
    private readonly lock: RedisLockService,
    private readonly alerts: AlertsService,
    @InjectQueue(QUEUE_NAMES.OUTBOUND) private readonly outboundQueue: Queue,
  ) {
    super();
  }

  async process(job: AiJob, token?: string) {
    const workersEnabled = this.config.get('WORKERS_ENABLED', 'true') !== 'false';
    if (!workersEnabled) {
      return { skipped: true };
    }

    // Serialize AI generation per conversation so a burst can't trigger
    // duplicate/conflicting Gemini calls and replies for the same thread.
    const { conversationId } = job.data;
    const lockKey = `ai:conversation:${conversationId}`;
    const lockToken = String(job.id ?? randomUUID());
    const acquired = await this.lock.acquire(lockKey, lockToken, conversationLockTtlSeconds());

    if (!acquired) {
      this.logger.debug({ conversationId }, 'Conversation busy — delaying AI job');
      await job.moveToDelayed(Date.now() + AI_LOCK_DELAY_MS, token);
      throw new DelayedError();
    }

    try {
      return await this.handleAiJob(job);
    } finally {
      await this.lock.release(lockKey, lockToken);
    }
  }

  private async handleAiJob(job: AiJob) {
    const { conversationId, messageId } = job.data;

    const { data: conversation, error: convError } = await this.supabase.client
      .from('conversations')
      .select(
        'id, channel, company_id, customer_ref, customer_name, assigned_agent_id, source, is_escalated, status',
      )
      .eq('id', conversationId)
      .single();

    if (convError || !conversation) {
      throw new Error(`Conversation not found: ${conversationId}`);
    }

    const companyId = conversation.company_id as string | null;
    const workspace = await loadWorkspaceContext(this.supabase, companyId);
    const aiConfig = await this.aiGeneration.loadWorkspaceAiConfig(companyId);

    if (!aiConfig.enabled) {
      this.logger.warn({ conversationId }, 'AI disabled for workspace — skipping');
      return { skipped: true, reason: 'ai_disabled' };
    }

    const { data: message, error: msgError } = await this.supabase.client
      .from('messages')
      .select('body')
      .eq('id', messageId)
      .single();

    if (msgError || !message) {
      throw new Error(`Message not found: ${messageId}`);
    }

    const customerMessage = message.body ?? '';
    const conversationStatus = String(conversation.status ?? 'open');

    if (conversation.is_escalated) {
      return { skipped: true, reason: 'awaiting_support' };
    }

    const supportOwnsThread =
      conversation.source === 'support' &&
      conversationStatus !== 'resolved' &&
      conversationStatus !== 'closed';

    if (supportOwnsThread) {
      return { skipped: true, reason: 'support_owned' };
    }

    if (containsKeyword(customerMessage, ESCALATION_KEYWORDS)) {
      if (workspace && !workspace.isOpen) {
        const outsideHoursMessage = await this.persistAndDeliverAiReply({
          conversation,
          body: buildOutsideHoursMessage(workspace.nextOpenLabel),
          sourceMessageId: messageId,
          needsAiReview: true,
          outsideHours: true,
        });

        await this.supabase.client
          .from('conversations')
          .update({ needs_ai_review: true, status: 'open' })
          .eq('id', conversationId);

        await this.notifyAssignee(conversation, NOTIFICATION_TYPES.CONVERSATION_AI_REVIEW);

        return {
          conversationId,
          escalated: false,
          outsideHours: true,
          aiMessageId: outsideHoursMessage?.id,
        };
      }

      const escalation = await this.conversations.escalateToAwaitingSupport(conversationId);
      const escalatedConversation = {
        ...conversation,
        assigned_agent_id: escalation.conversation.assignedAgentId ?? conversation.assigned_agent_id,
        is_escalated: true,
        source: 'ai',
      };

      const handoffMessage = await this.persistAndDeliverAiReply({
        conversation: escalatedConversation,
        body: HANDOFF_MESSAGE,
        sourceMessageId: messageId,
        needsAiReview: false,
        escalated: true,
      });

      if (!escalation.conversation.assignedAgentId) {
        await this.notifyAssignee(escalatedConversation, NOTIFICATION_TYPES.CONVERSATION_ESCALATED);
      }

      return { conversationId, escalated: true, aiMessageId: handoffMessage?.id };
    }

    let history:
      | Array<{ role: 'user' | 'assistant'; text: string }>
      | undefined;

    if (aiConfig.useCustomerHistory) {
      history = await this.buildHistoryContext(conversationId, messageId);
    }

    let aiText: string;
    let needsAiReview = false;

    try {
      const result = await this.aiGeneration.generateReply({
        companyId: companyId ?? '',
        customerMessage,
        history,
        workspaceInstruction: workspace?.aiInstruction,
        allowHumanEscalation: workspace?.isOpen ?? true,
      });
      aiText = result.text;
      needsAiReview = result.needsAiReview;
    } catch (error) {
      if (error instanceof BadRequestException) {
        return this.handleGeminiFailure(
          conversation,
          conversationId,
          messageId,
          'configuration_error',
          undefined,
          error.message,
        );
      }
      if (error instanceof GeminiApiError) {
        if (isRetryableGeminiError(error)) {
          this.logger.warn(
            { conversationId, status: error.status, err: error.detail },
            'Transient Gemini error — rethrowing for BullMQ retry',
          );
          throw error;
        }
        return this.handleGeminiFailure(
          conversation,
          conversationId,
          messageId,
          'gemini_error',
          error.status,
          error.detail,
        );
      }
      throw error;
    }

    if (needsAiReview) {
      await this.supabase.client
        .from('conversations')
        .update({ needs_ai_review: true })
        .eq('id', conversationId);

      await this.notifyAssignee(conversation, NOTIFICATION_TYPES.CONVERSATION_AI_REVIEW);
    }

    const aiMessage = await this.persistAndDeliverAiReply({
      conversation,
      body: aiText,
      sourceMessageId: messageId,
      needsAiReview,
    });

    return { conversationId, aiMessageId: aiMessage?.id, needsAiReview };
  }

  /**
   * On non-retryable Gemini failures (config errors, global budget cap, 4xx):
   * send a customer-facing fallback, escalate to support, log, and alert.
   * Transient errors (429 from Google, 5xx, timeouts) are rethrown so BullMQ
   * retry/backoff applies.
   */
  private async handleGeminiFailure(
    conversation: Record<string, unknown>,
    conversationId: string,
    messageId: string,
    reason: 'gemini_error' | 'configuration_error',
    status: number | undefined,
    detail: string,
  ) {
    this.logger.error(
      { conversationId, status, reason, err: detail },
      'Gemini API failed — sending fallback and escalating to support',
    );

    await this.alerts.notifyFailure({
      source: 'Gemini',
      conversationId,
      detail: `${reason}${status ? ` (status ${status})` : ''}: ${detail}`,
    });

    const escalation = await this.conversations.escalateToAwaitingSupport(conversationId);
    const escalatedConversation = {
      ...conversation,
      assigned_agent_id:
        escalation.conversation.assignedAgentId ?? conversation.assigned_agent_id,
      is_escalated: true,
      source: 'ai',
    };

    const fallback = await this.persistAndDeliverAiReply({
      conversation: escalatedConversation,
      body: GEMINI_FALLBACK_MESSAGE,
      sourceMessageId: messageId,
      needsAiReview: false,
      escalated: true,
    });

    if (!escalation.conversation.assignedAgentId) {
      await this.notifyAssignee(
        escalatedConversation,
        NOTIFICATION_TYPES.CONVERSATION_ESCALATED,
      );
    }

    return {
      conversationId,
      escalated: true,
      geminiFailed: true,
      reason,
      aiMessageId: fallback?.id,
    };
  }

  private async notifyAssignee(
    conversation: Record<string, unknown>,
    type: string,
  ) {
    const companyId = (conversation.company_id as string | null) ?? null;
    const assigneeId = conversation.assigned_agent_id as string | null | undefined;
    if (!companyId || !assigneeId) return;

    await this.notifications.notifyAssignee(companyId, assigneeId, type, {
      id: String(conversation.id),
      channel: String(conversation.channel),
      customerName: conversation.customer_name as string | null,
      companyId,
    });
  }

  private async buildHistoryContext(
    conversationId: string,
    currentMessageId: string,
  ): Promise<Array<{ role: 'user' | 'assistant'; text: string }>> {
    const { data: rows } = await this.supabase.client
      .from('messages')
      .select('sender_type, body, created_at')
      .eq('conversation_id', conversationId)
      .neq('id', currentMessageId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (!rows?.length) return [];

    return [...rows]
      .reverse()
      .map((row) => {
        const text = row.body ?? '';
        if (!text.trim()) return null;
        const role: 'user' | 'assistant' =
          row.sender_type === 'customer' ? 'user' : 'assistant';
        return { role, text };
      })
      .filter((row): row is { role: 'user' | 'assistant'; text: string } => row !== null);
  }

  private async resolveChannelCredentials(
    companyId: string | null,
    channel: string,
  ): Promise<{ phoneNumberId?: string; accessToken?: string }> {
    return this.integrations.resolveOutboundCredentials(companyId, channel);
  }

  private async persistAndDeliverAiReply(params: {
    conversation: Record<string, unknown>;
    body: string;
    sourceMessageId: string;
    needsAiReview?: boolean;
    escalated?: boolean;
    outsideHours?: boolean;
  }) {
    const conversationId = String(params.conversation.id);
    const channel = String(params.conversation.channel);
    const companyId = (params.conversation.company_id as string | null) ?? null;
    const idempotencyKey = randomUUID();
    const text = params.body.trim();
    if (!text) return null;

    const { data: row, error } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        idempotency_key: idempotencyKey,
        channel,
        sender_type: 'ai',
        content_type: 'text',
        body: text,
        status: 'queued',
        sent_at: new Date().toISOString(),
        metadata: {
          sourceMessageId: params.sourceMessageId,
          draft: params.needsAiReview ?? false,
          escalated: params.escalated ?? false,
          outsideHours: params.outsideHours ?? false,
        },
      })
      .select('*')
      .single();

    if (error || !row) {
      this.logger.error({ conversationId, err: error }, 'Failed to persist AI message');
      return null;
    }

    const conversationPatch: Record<string, unknown> = {
      last_message_at: row.created_at,
      last_message_snippet: text.slice(0, 120),
      unread_count: 0,
      source: 'ai',
    };

    if (params.escalated) {
      conversationPatch.is_escalated = true;
      conversationPatch.status = 'escalated';
      conversationPatch.activity_status = 'escalated';
      conversationPatch.needs_ai_review = false;
    } else {
      conversationPatch.is_escalated = false;
      conversationPatch.needs_ai_review = params.needsAiReview ?? false;
      conversationPatch.status = 'open';
      conversationPatch.activity_status = 'pending';

      if (params.conversation.source === 'support') {
        conversationPatch.assigned_agent_id = null;
      }
    }

    await this.supabase.client
      .from('conversations')
      .update(conversationPatch)
      .eq('id', conversationId);

    const credentials = await this.resolveChannelCredentials(companyId, channel);

    await this.outboundQueue.add('send', {
      messageId: row.id,
      conversationId,
      idempotencyKey,
      channel,
      recipientRef: params.conversation.customer_ref,
      text,
      phoneNumberId: credentials.phoneNumberId,
      accessToken: credentials.accessToken,
    });

    this.socketEvents.emitToConversation(conversationId, 'message:new', {
      id: row.id,
      conversationId,
      body: text,
      senderType: row.sender_type,
      contentType: row.content_type,
      status: row.status,
      createdAt: row.created_at,
    });

    this.socketEvents.emitToConversation(conversationId, 'ai:response_ready', {
      conversationId,
      messageId: row.id,
      body: text,
      draft: params.needsAiReview ?? false,
      needsAiReview: params.needsAiReview ?? false,
      escalated: params.escalated ?? false,
    });

    return row;
  }
}

export { ESCALATION_SUGGESTION, HANDOFF_MESSAGE };
