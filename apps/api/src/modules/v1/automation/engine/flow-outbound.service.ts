import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../../../../config/supabase.service';
import { QUEUE_NAMES } from '../../../../common/constants/roles';
import { SocketEventsService } from '../../../../socket/socket-events.service';
import { IntegrationsService } from '../../integrations/integrations.service';
import {
  ClientMessage,
  ExecutionGraph,
  MessengerPayload,
  PlatformPayload,
  WhatsAppPayload,
} from '../domain/flow.types';

type ChannelPayload = WhatsAppPayload | MessengerPayload;

type OutboundChannelCredentials = {
  phoneNumberId?: string;
  accessToken?: string;
};

type PersistedFlowMessage = {
  row: Record<string, unknown>;
  displayText: string;
  channelPayload: ChannelPayload | null;
  idempotencyKey: string;
};

@Injectable()
export class FlowOutboundService {
  private readonly logger = new Logger(FlowOutboundService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly integrations: IntegrationsService,
    @InjectQueue(QUEUE_NAMES.OUTBOUND) private readonly outboundQueue: Queue,
  ) {}

  /**
   * Persists flow replies and enqueues outbound delivery.
   *
   * DB inserts run in parallel; outbound jobs are enqueued sequentially so Redis
   * job order matches the flow message array. OutboundProcessor serializes Meta
   * sends per conversation via outbound:conversation:* (see outbound.processor.ts).
   */
  async deliver(
    conversation: Record<string, unknown>,
    messages: ClientMessage[],
    graph?: ExecutionGraph,
  ): Promise<void> {
    const channel = String(conversation.channel ?? 'whatsapp');
    const conversationId = String(conversation.id);
    const companyId = (conversation.company_id as string | null | undefined) ?? null;

    const triggerNode = graph?.nodes[graph.triggerNodeId];
    const triggerType = String(triggerNode?.data?.triggerType ?? 'keyword');

    const deliverable = messages
      .map((message) => this.prepareMessage(message, channel, triggerType))
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (deliverable.length === 0) return;

    const outboundCredentials = await this.integrations.resolveOutboundCredentials(
      companyId,
      channel,
    );

    const persistedResults = await Promise.all(
      deliverable.map((item) => this.insertFlowMessage(conversationId, channel, conversation, item)),
    );

    const persisted = persistedResults.filter(
      (item): item is PersistedFlowMessage => item !== null,
    );
    if (persisted.length === 0) return;

    const last = persisted[persisted.length - 1]!;
    await this.supabase.client
      .from('conversations')
      .update({
        last_message_at: last.row.created_at,
        last_message_snippet: String(last.row.body ?? last.displayText).slice(0, 120),
        unread_count: 0,
      })
      .eq('id', conversationId);

    for (const item of persisted) {
      await this.enqueueOutboundJob(
        conversation,
        conversationId,
        channel,
        item,
        outboundCredentials,
      );

      this.socketEvents.emitToConversation(conversationId, 'message:new', {
        id: item.row.id,
        conversationId,
        body: item.row.body,
        senderType: item.row.sender_type,
        contentType: item.row.content_type,
        status: item.row.status,
        createdAt: item.row.created_at,
      });
    }
  }

  private prepareMessage(
    message: ClientMessage,
    channel: string,
    triggerType: string,
  ): {
    displayText: string;
    channelPayload: ChannelPayload | null;
  } | null {
    const displayText = message.body?.trim() ?? '';
    let channelPayload = this.pickChannelPayload(message.platformPayload, channel);

    // Yes/No synonym lists are duplicated in flow-engine.service.ts and FlowTestPanel.tsx — worth centralizing later.
    if (
      triggerType === 'keyword' &&
      message.sourceNodeType === 'questionYesNo' &&
      channelPayload &&
      (channelPayload.type === 'interactive_buttons' || channelPayload.type === 'quick_replies')
    ) {
      const text = displayText || this.fallbackBodyFromPayload(channelPayload);
      channelPayload = this.toPlainTextChannelPayload(text, channel);
    }

    if (!displayText && !channelPayload) return null;
    return { displayText, channelPayload };
  }

  private toPlainTextChannelPayload(text: string, channel: string): ChannelPayload {
    const ch = channel.toLowerCase();
    if (ch === 'whatsapp') return { type: 'text', body: text };
    return { type: 'text', text };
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

  private async insertFlowMessage(
    conversationId: string,
    channel: string,
    conversation: Record<string, unknown>,
    item: { displayText: string; channelPayload: ChannelPayload | null },
  ): Promise<PersistedFlowMessage | null> {
    const idempotencyKey = randomUUID();
    const body = item.displayText || this.fallbackBodyFromPayload(item.channelPayload);

    const { data: row, error } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        idempotency_key: idempotencyKey,
        channel: conversation.channel,
        sender_type: 'system',
        content_type: 'text',
        body,
        status: 'queued',
        sent_at: new Date().toISOString(),
        metadata: item.channelPayload ? { flowChannelPayload: item.channelPayload } : {},
      })
      .select('*')
      .single();

    if (error || !row) {
      this.logger.error({ conversationId, err: error }, 'Failed to persist flow message');
      return null;
    }

    return {
      row,
      displayText: item.displayText,
      channelPayload: item.channelPayload,
      idempotencyKey,
    };
  }

  private async enqueueOutboundJob(
    conversation: Record<string, unknown>,
    conversationId: string,
    channel: string,
    item: PersistedFlowMessage,
    outboundCredentials: OutboundChannelCredentials,
  ): Promise<void> {
    await this.outboundQueue.add('send', {
      messageId: item.row.id,
      conversationId,
      idempotencyKey: item.idempotencyKey,
      channel,
      recipientRef: conversation.customer_ref,
      text: item.displayText || this.fallbackBodyFromPayload(item.channelPayload),
      channelPayload: item.channelPayload ?? undefined,
      phoneNumberId: outboundCredentials.phoneNumberId,
      accessToken: outboundCredentials.accessToken,
    });
  }

  private fallbackBodyFromPayload(payload: ChannelPayload | null): string {
    if (!payload) return '';
    if ('body' in payload && typeof payload.body === 'string') return payload.body.trim();
    if ('text' in payload && typeof payload.text === 'string') return payload.text.trim();
    return '';
  }
}
