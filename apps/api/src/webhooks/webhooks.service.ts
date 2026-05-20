import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { normalizeWhatsAppMessage, normalizeMetaMessage } from '../common/helpers/normalize-message';
import { SocketEventsService } from '../socket/socket-events.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { verifyMetaWebhookSignature } = require('../utils/webhookSignature');

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    @InjectQueue(QUEUE_NAMES.INBOUND) private readonly inboundQueue: Queue,
  ) {}

  verifySignature(rawBody: Buffer, signatureHeader?: string): boolean {
    return verifyMetaWebhookSignature(rawBody, signatureHeader);
  }

  private async findOrCreateConversation(
    channel: string,
    customerRef: string,
    customerName?: string | null,
  ) {
    const { data: existing } = await this.supabase.client
      .from('conversations')
      .select('id')
      .eq('channel', channel)
      .eq('customer_ref', customerRef)
      .maybeSingle();

    if (existing) return existing;

    const { data, error } = await this.supabase.client
      .from('conversations')
      .insert({
        channel,
        customer_ref: customerRef,
        customer_name: customerName ?? null,
        source: 'support',
        status: 'open',
      })
      .select('id')
      .single();

    if (error) throw error;
    return data;
  }

  async saveRawWhatsAppMessage(
    channel: string,
    normalized: ReturnType<typeof normalizeWhatsAppMessage>,
  ) {
    const conversation = await this.findOrCreateConversation(
      channel,
      normalized.senderPhone,
      normalized.senderName,
    );

    const { data, error } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        meta_message_id: normalized.metaMessageId,
        channel,
        sender_type: 'customer',
        sender_ref: normalized.senderPhone,
        content_type: normalized.messageType === 'text' ? 'text' : 'document',
        body: normalized.content,
        media_url: normalized.mediaUrl,
        status: 'raw',
        received_at: normalized.timestamp,
        metadata: { raw: normalized.rawPayload },
      })
      .select('id')
      .maybeSingle();

    if (error?.code === '23505') {
      return null;
    }
    if (error) throw error;
    return data;
  }

  async enqueueInbound(messageId: string, customerName?: string | null) {
    await this.inboundQueue.add('process', {
      messageId,
      customerName,
      source: 'webhook',
    });
  }

  async handleWhatsAppPayload(body: Record<string, any>) {
    const entries = body.entry ?? [];

    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const contacts = value.contacts ?? [];

        for (const status of value.statuses ?? []) {
          await this.handleWhatsAppStatus(status);
        }

        for (const message of value.messages ?? []) {
          const contact = contacts.find((c: any) => c.wa_id === message.from);
          const normalized = normalizeWhatsAppMessage(message, contact);
          const saved = await this.saveRawWhatsAppMessage('whatsapp', normalized);

          if (saved?.id) {
            await this.enqueueInbound(saved.id, normalized.senderName);
          }
        }
      }
    }
  }

  async handleWhatsAppStatus(status: Record<string, any>) {
    const metaMessageId = status.id;
    const statusMap: Record<string, string> = {
      sent: 'sent',
      delivered: 'delivered',
      read: 'read',
      failed: 'failed',
    };
    const mapped = statusMap[status.status];
    if (!mapped) return;

    const patch: Record<string, unknown> = { status: mapped };
    const now = new Date().toISOString();
    if (mapped === 'delivered') patch.delivered_at = now;
    if (mapped === 'read') patch.read_at = now;
    if (mapped === 'sent') patch.sent_at = now;
    if (mapped === 'failed') {
      patch.error_message = status.errors?.[0]?.title ?? 'Delivery failed';
    }

    const { data } = await this.supabase.client
      .from('messages')
      .update(patch)
      .eq('meta_message_id', metaMessageId)
      .select('*')
      .maybeSingle();

    if (data) {
      this.socketEvents.emitToConversation(data.conversation_id, 'message:status_update', {
        id: data.id,
        conversationId: data.conversation_id,
        status: data.status,
        deliveredAt: data.delivered_at,
        readAt: data.read_at,
        errorMessage: data.error_message,
      });
    }
  }

  async handleMetaPayload(body: Record<string, any>) {
    const channel = body.object === 'instagram' ? 'instagram' : 'facebook';

    for (const entry of body.entry ?? []) {
      for (const messaging of entry.messaging ?? []) {
        const normalized = normalizeMetaMessage(messaging);
        if (!normalized) continue;

        const conversation = await this.findOrCreateConversation(
          channel,
          normalized.senderPhone,
          normalized.senderName,
        );

        const { data, error } = await this.supabase.client
          .from('messages')
          .insert({
            conversation_id: conversation.id,
            meta_message_id: normalized.metaMessageId,
            channel,
            sender_type: 'customer',
            sender_ref: normalized.senderPhone,
            content_type: normalized.messageType === 'text' ? 'text' : 'document',
            body: normalized.content,
            media_url: normalized.mediaUrl,
            status: 'raw',
            received_at: normalized.timestamp,
            metadata: { raw: normalized.rawPayload },
          })
          .select('id')
          .maybeSingle();

        if (error?.code === '23505') continue;
        if (error) throw error;
        if (data?.id) {
          await this.enqueueInbound(data.id, normalized.senderName);
        }
      }
    }
  }
}
