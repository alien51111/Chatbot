import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { SocketEventsService } from '../socket/socket-events.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  sendTextMessageWithVariants,
  sendMessengerTextMessage,
} = require('../utils/metaApi');

@Processor(QUEUE_NAMES.OUTBOUND)
export class OutboundProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboundProcessor.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  async process(
    job: Job<{
      messageId: string;
      conversationId?: string;
      channel: string;
      recipientRef?: string;
      text?: string;
      phoneNumberId?: string;
      accessToken?: string;
    }>,
  ) {
    const workersEnabled = this.config.get('WORKERS_ENABLED', 'true') !== 'false';
    if (!workersEnabled) {
      return { skipped: true };
    }

    const {
      messageId,
      channel,
      recipientRef,
      text,
      phoneNumberId = this.config.get('WHATSAPP_PHONE_NUMBER_ID'),
      accessToken =
        this.config.get<string>('WHATSAPP_ACCESS_TOKEN') ??
        this.config.get<string>('WHATSAPP_TOKEN'),
    } = job.data;

    try {
      let metaMessageId: string | undefined;

      if (channel === 'whatsapp') {
        const result = await sendTextMessageWithVariants({
          phoneNumberId,
          accessToken,
          to: recipientRef,
          text,
        });
        metaMessageId = result.messageId;
      } else {
        const result = await sendMessengerTextMessage({
          accessToken,
          recipientId: recipientRef,
          text,
        });
        metaMessageId = result.messageId;
      }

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
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error({ messageId, err: message }, 'Outbound send failed');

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

      throw error;
    }
  }
}
