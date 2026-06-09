import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { normalizeWhatsAppMessage, normalizeMetaMessage } from '../common/helpers/normalize-message';
import { IntegrationsService } from '../modules/v1/integrations/integrations.service';
import { WorkspaceIntegrationRow } from '../modules/v1/integrations/integration.types';
import { SocketEventsService } from '../socket/socket-events.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { verifyMetaWebhookSignature } = require('../utils/webhookSignature');

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly integrations: IntegrationsService,
    @InjectQueue(QUEUE_NAMES.INBOUND) private readonly inboundQueue: Queue,
  ) {}

  verifySignature(rawBody: Buffer, signatureHeader?: string, appSecret?: string): boolean {
    return verifyMetaWebhookSignature(rawBody, signatureHeader, appSecret);
  }

  async resolveWhatsAppIntegration(body: Record<string, any>) {
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const phoneNumberId = change.value?.metadata?.phone_number_id;
        if (phoneNumberId) {
          return this.integrations.findByWhatsAppPhoneNumberId(String(phoneNumberId));
        }
      }
    }
    return null;
  }

  async resolveMetaIntegration(body: Record<string, any>) {
    const channel = body.object === 'instagram' ? 'instagram' : 'facebook';
    const entryId = body.entry?.[0]?.id;
    if (!entryId) return null;

    if (channel === 'instagram') {
      return this.integrations.findByInstagramAccountId(String(entryId));
    }
    return this.integrations.findByFacebookPageId(String(entryId));
  }

  private async findOrCreateConversation(
    channel: string,
    customerRef: string,
    customerName?: string | null,
    companyId?: string | null,
  ) {
    let query = this.supabase.client
      .from('conversations')
      .select('id')
      .eq('channel', channel)
      .eq('customer_ref', customerRef);

    if (companyId) {
      query = query.eq('company_id', companyId);
    }

    const { data: existing } = await query.maybeSingle();
    if (existing) return { id: existing.id as string, isNew: false };

    const { data, error } = await this.supabase.client
      .from('conversations')
      .insert({
        channel,
        customer_ref: customerRef,
        customer_name: customerName ?? null,
        company_id: companyId ?? null,
        source: 'ai',
        status: 'open',
      })
      .select('id')
      .single();

    if (error) throw error;
    return { id: data.id as string, isNew: true };
  }

  async saveRawWhatsAppMessage(
    channel: string,
    normalized: ReturnType<typeof normalizeWhatsAppMessage>,
    integration: WorkspaceIntegrationRow | null,
  ) {
    const companyId = integration?.workspace_id ?? null;
    const conversation = await this.findOrCreateConversation(
      channel,
      normalized.senderPhone,
      normalized.senderName,
      companyId,
    );

    const { data, error } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        company_id: companyId,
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
    return { id: data!.id as string, isNewConversation: conversation.isNew };
  }

  async enqueueInbound(messageId: string, customerName?: string | null, isNewConversation?: boolean) {
    await this.inboundQueue.add('process', {
      messageId,
      customerName,
      isNewConversation: isNewConversation ?? false,
      source: 'webhook',
    });
  }

  async handleWhatsAppPayload(
    body: Record<string, any>,
    integration: WorkspaceIntegrationRow | null,
  ) {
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
          const saved = await this.saveRawWhatsAppMessage('whatsapp', normalized, integration);

          if (saved?.id) {
            await this.enqueueInbound(saved.id, normalized.senderName, saved.isNewConversation);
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

  async handleMetaPayload(
    body: Record<string, any>,
    integration: WorkspaceIntegrationRow | null,
  ) {
    const channel = body.object === 'instagram' ? 'instagram' : 'facebook';
    const companyId = integration?.workspace_id ?? null;

    for (const entry of body.entry ?? []) {
      for (const messaging of entry.messaging ?? []) {
        const normalized = normalizeMetaMessage(messaging);
        if (!normalized) continue;

        const conversation = await this.findOrCreateConversation(
          channel,
          normalized.senderPhone,
          normalized.senderName,
          companyId,
        );

        const { data, error } = await this.supabase.client
          .from('messages')
          .insert({
            conversation_id: conversation.id,
            company_id: companyId,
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
          await this.enqueueInbound(data.id, normalized.senderName, conversation.isNew);
        }
      }
    }
  }
}
