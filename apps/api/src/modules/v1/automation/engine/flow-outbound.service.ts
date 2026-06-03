import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../../../../config/supabase.service';
import { QUEUE_NAMES } from '../../../../common/constants/roles';
import { SocketEventsService } from '../../../../socket/socket-events.service';
import { IntegrationsService } from '../../integrations/integrations.service';
import { ClientMessage } from '../domain/flow.types';

@Injectable()
export class FlowOutboundService {
  private readonly logger = new Logger(FlowOutboundService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    private readonly integrations: IntegrationsService,
    @InjectQueue(QUEUE_NAMES.OUTBOUND) private readonly outboundQueue: Queue,
  ) {}

  async deliver(
    conversation: Record<string, unknown>,
    messages: ClientMessage[],
  ): Promise<void> {
    for (const message of messages) {
      const text = message.body?.trim();
      if (!text) continue;

      await this.sendText(conversation, text);
    }
  }

  private async sendText(
    conversation: Record<string, unknown>,
    text: string,
  ): Promise<void> {
    const conversationId = String(conversation.id);
    const idempotencyKey = randomUUID();

    const { data: row, error } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        idempotency_key: idempotencyKey,
        channel: conversation.channel,
        sender_type: 'system',
        content_type: 'text',
        body: text,
        status: 'queued',
        sent_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error || !row) {
      this.logger.error({ conversationId, err: error }, 'Failed to persist flow message');
      return;
    }

    await this.supabase.client
      .from('conversations')
      .update({
        last_message_at: row.created_at,
        last_message_snippet: text.slice(0, 120),
        unread_count: 0,
      })
      .eq('id', conversationId);

    const outboundCredentials = await this.integrations.resolveOutboundCredentials(
      (conversation.company_id as string | null | undefined) ?? null,
      String(conversation.channel),
    );

    await this.outboundQueue.add('send', {
      messageId: row.id,
      conversationId,
      idempotencyKey,
      channel: conversation.channel,
      recipientRef: conversation.customer_ref,
      text,
      phoneNumberId: outboundCredentials.phoneNumberId,
      accessToken: outboundCredentials.accessToken,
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
  }
}
