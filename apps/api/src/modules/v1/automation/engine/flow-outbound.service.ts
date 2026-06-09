import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../../../../config/supabase.service';
import { QUEUE_NAMES } from '../../../../common/constants/roles';
import { SocketEventsService } from '../../../../socket/socket-events.service';
import { IntegrationsService } from '../../integrations/integrations.service';
import {
  ClientMessage,
  MessengerPayload,
  PlatformPayload,
  WhatsAppPayload,
} from '../domain/flow.types';

type ChannelPayload = WhatsAppPayload | MessengerPayload;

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
      await this.sendClientMessage(conversation, message);
    }
  }

  private pickChannelPayload(
    platformPayload: PlatformPayload | undefined,
    channel: string,
  ): ChannelPayload | null {
    if (!platformPayload) return null;
    const ch = channel.toLowerCase();
    if (ch === 'whatsapp') return platformPayload.whatsapp;
    if (ch === 'instagram') return platformPayload.instagram ?? platformPayload.messenger;
    return platformPayload.messenger ?? platformPayload.instagram;
  }

  private async sendClientMessage(
    conversation: Record<string, unknown>,
    message: ClientMessage,
  ): Promise<void> {
    const channel = String(conversation.channel ?? 'whatsapp');
    const displayText = message.body?.trim() ?? '';
    const channelPayload = this.pickChannelPayload(message.platformPayload, channel);

    if (!displayText && !channelPayload) return;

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
        body: displayText || this.fallbackBodyFromPayload(channelPayload),
        status: 'queued',
        sent_at: new Date().toISOString(),
        metadata: channelPayload ? { flowChannelPayload: channelPayload } : {},
      })
      .select('*')
      .single();

    if (error || !row) {
      this.logger.error({ conversationId, err: error }, 'Failed to persist flow message');
      return;
    }

    const snippet = (row.body ?? displayText).slice(0, 120);
    await this.supabase.client
      .from('conversations')
      .update({
        last_message_at: row.created_at,
        last_message_snippet: snippet,
        unread_count: 0,
      })
      .eq('id', conversationId);

    const outboundCredentials = await this.integrations.resolveOutboundCredentials(
      (conversation.company_id as string | null | undefined) ?? null,
      channel,
    );

    await this.outboundQueue.add('send', {
      messageId: row.id,
      conversationId,
      idempotencyKey,
      channel,
      recipientRef: conversation.customer_ref,
      text: displayText || this.fallbackBodyFromPayload(channelPayload),
      channelPayload: channelPayload ?? undefined,
      phoneNumberId: outboundCredentials.phoneNumberId,
      accessToken: outboundCredentials.accessToken,
    });

    this.socketEvents.emitToConversation(conversationId, 'message:new', {
      id: row.id,
      conversationId,
      body: row.body,
      senderType: row.sender_type,
      contentType: row.content_type,
      status: row.status,
      createdAt: row.created_at,
    });
  }

  private fallbackBodyFromPayload(payload: ChannelPayload | null): string {
    if (!payload) return '';
    if ('body' in payload && typeof payload.body === 'string') return payload.body.trim();
    if ('text' in payload && typeof payload.text === 'string') return payload.text.trim();
    return '';
  }
}
