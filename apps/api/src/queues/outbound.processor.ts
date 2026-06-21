import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DelayedError, Job } from 'bullmq';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { SocketEventsService } from '../socket/socket-events.service';
import { AlertsService } from '../common/alerts/alerts.service';
import type { MessengerPayload, WhatsAppPayload } from '../modules/v1/automation/domain/flow.types';
import { RedisLockService } from './redis-lock.service';
import {
  conversationLockTtlSeconds,
  OUTBOUND_WORKER_CONCURRENCY,
  WORKER_DRAIN_DELAY,
  WORKER_STALLED_INTERVAL,
} from './worker-config.util';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  sendTextMessageWithVariants,
  sendWhatsAppInteractiveButtons,
  sendWhatsAppInteractiveList,
  sendMessengerTextMessage,
  sendMessengerQuickReplies,
} = require('../utils/metaApi');

type OutboundJobData = {
  messageId: string;
  conversationId?: string;
  channel: string;
  recipientRef?: string;
  text?: string;
  channelPayload?: WhatsAppPayload | MessengerPayload;
  phoneNumberId?: string;
  accessToken?: string;
};

const LOCK_DELAY_MS = 1500;

// Different conversations send in parallel; the outbound:conversation:* mutex
// serializes Meta API calls for the same thread so multi-step flows stay ordered.
@Processor(QUEUE_NAMES.OUTBOUND, {
  concurrency: OUTBOUND_WORKER_CONCURRENCY,
  drainDelay: WORKER_DRAIN_DELAY,
  stalledInterval: WORKER_STALLED_INTERVAL,
})
export class OutboundProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboundProcessor.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    private readonly alerts: AlertsService,
    private readonly lock: RedisLockService,
  ) {
    super();
  }

  async process(job: Job<OutboundJobData>, token?: string) {
    const workersEnabled = this.config.get('WORKERS_ENABLED', 'true') !== 'false';
    if (!workersEnabled) {
      return { skipped: true };
    }

    const sendParams = this.buildSendParams(job);
    const conversationId = await this.resolveConversationId(job);

    if (!conversationId) {
      return this.runSendJob(job, sendParams);
    }

    const lockKey = `outbound:conversation:${conversationId}`;
    const lockToken = String(job.id ?? randomUUID());
    const acquired = await this.lock.acquire(lockKey, lockToken, conversationLockTtlSeconds());

    if (!acquired) {
      this.logger.debug(
        { conversationId, messageId: job.data.messageId },
        'Conversation outbound busy — delaying send job',
      );
      await job.moveToDelayed(Date.now() + LOCK_DELAY_MS, token);
      throw new DelayedError();
    }

    let metaMessageId: string | undefined;
    try {
      metaMessageId = await this.dispatchSend(sendParams);
    } catch (error) {
      return this.handleSendFailure(job, sendParams.messageId, sendParams.channel, error);
    } finally {
      await this.lock.release(lockKey, lockToken);
    }

    return this.persistSendResult(job, sendParams.messageId, metaMessageId);
  }

  private buildSendParams(job: Job<OutboundJobData>) {
    const {
      messageId,
      channel,
      recipientRef,
      text,
      channelPayload,
      phoneNumberId = this.config.get('WHATSAPP_PHONE_NUMBER_ID'),
      accessToken =
        this.config.get<string>('WHATSAPP_ACCESS_TOKEN') ??
        this.config.get<string>('WHATSAPP_TOKEN'),
    } = job.data;

    return {
      messageId,
      channel,
      recipientRef,
      text,
      channelPayload,
      phoneNumberId,
      accessToken,
    };
  }

  private async resolveConversationId(job: Job<OutboundJobData>): Promise<string | null> {
    if (job.data.conversationId) {
      return String(job.data.conversationId);
    }

    const { data } = await this.supabase.client
      .from('messages')
      .select('conversation_id')
      .eq('id', job.data.messageId)
      .maybeSingle();

    return data?.conversation_id ? String(data.conversation_id) : null;
  }

  private async runSendJob(
    job: Job<OutboundJobData>,
    sendParams: ReturnType<OutboundProcessor['buildSendParams']>,
  ) {
    try {
      const metaMessageId = await this.dispatchSend(sendParams);
      return await this.persistSendResult(job, sendParams.messageId, metaMessageId);
    } catch (error) {
      return this.handleSendFailure(job, sendParams.messageId, sendParams.channel, error);
    }
  }

  private async persistSendResult(
    job: Job<OutboundJobData>,
    messageId: string,
    metaMessageId: string | undefined,
  ) {
    try {
      const { data: updated } = await this.supabase.client
        .from('messages')
        .update({
          status: 'sent',
          meta_message_id: metaMessageId ?? null,
          sent_at: new Date().toISOString(),
        })
        .eq('id', messageId)
        .select('*')
        .single();

      if (updated) {
        this.socketEvents.emitToConversation(
          updated.conversation_id,
          'message:status_update',
          {
            id: updated.id,
            conversationId: updated.conversation_id,
            status: updated.status,
            metaMessageId: updated.meta_message_id,
          },
        );
      }

      return { messageId, metaMessageId };
    } catch (error) {
      return this.handleSendFailure(job, messageId, job.data.channel, error);
    }
  }

  private async handleSendFailure(
    job: Job<OutboundJobData>,
    messageId: string,
    channel: string,
    error: unknown,
  ): Promise<never> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error({ messageId, err: message }, 'Outbound send failed');

    await this.alerts.notifyFailure({
      source: 'Meta outbound',
      conversationId: job.data.conversationId,
      detail: `channel=${channel} message=${messageId}: ${message}`,
    });

    const { data: failed } = await this.supabase.client
      .from('messages')
      .update({ status: 'failed', error_message: message })
      .eq('id', messageId)
      .select('conversation_id, id, status')
      .single();

    if (failed) {
      this.socketEvents.emitToConversation(
        failed.conversation_id,
        'message:status_update',
        {
          id: failed.id,
          conversationId: failed.conversation_id,
          status: failed.status,
          errorMessage: message,
        },
      );
    }

    throw error instanceof Error ? error : new Error(message);
  }

  private async dispatchSend(params: {
    channel: string;
    recipientRef?: string;
    text?: string;
    channelPayload?: WhatsAppPayload | MessengerPayload;
    phoneNumberId?: string;
    accessToken?: string;
  }): Promise<string | undefined> {
    const { channel, recipientRef, text, channelPayload, phoneNumberId, accessToken } = params;

    if (channel === 'whatsapp' && channelPayload) {
      if (channelPayload.type === 'interactive_buttons') {
        const result = await sendWhatsAppInteractiveButtons({
          phoneNumberId,
          accessToken,
          to: recipientRef,
          body: channelPayload.body,
          buttons: channelPayload.buttons,
        });
        return result.messageId;
      }
      if (channelPayload.type === 'interactive_list') {
        const result = await sendWhatsAppInteractiveList({
          phoneNumberId,
          accessToken,
          to: recipientRef,
          body: channelPayload.body,
          sections: channelPayload.sections,
        });
        return result.messageId;
      }
    }

    if (channelPayload?.type === 'quick_replies') {
      const result = await sendMessengerQuickReplies({
        accessToken,
        recipientId: recipientRef,
        text: channelPayload.text,
        quickReplies: channelPayload.quick_replies.map((qr) => ({
          title: qr.title,
          payload: qr.payload,
        })),
      });
      return result.messageId;
    }

    if (channel === 'whatsapp') {
      const result = await sendTextMessageWithVariants({
        phoneNumberId,
        accessToken,
        to: recipientRef,
        text: text ?? '',
      });
      return result.messageId;
    }

    const result = await sendMessengerTextMessage({
      accessToken,
      recipientId: recipientRef,
      text: text ?? '',
    });
    return result.messageId;
  }
}
