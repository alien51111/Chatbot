import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { ConversationAccessService } from '../common/services/conversation-access.service';
import { Profile } from '../common/types/profile.types';
import { SocketEventsService } from '../socket/socket-events.service';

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
export class MessagesService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly access: ConversationAccessService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    @InjectQueue(QUEUE_NAMES.OUTBOUND) private readonly outboundQueue: Queue,
  ) {}

  async getMessageById(profile: Profile, messageId: string) {
    const { data: message, error } = await this.supabase.client
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .single();

    if (error || !message) {
      throw new NotFoundException('Message not found');
    }

    await this.access.assertAccess(profile, message.conversation_id);
    return { message: formatMessage(message) };
  }

  async retryFailedMessage(profile: Profile, messageId: string) {
    const { data: message, error } = await this.supabase.client
      .from('messages')
      .select('*, conversations(customer_ref, channel)')
      .eq('id', messageId)
      .single();

    if (error || !message) {
      throw new NotFoundException('Message not found');
    }

    await this.access.assertAccess(profile, message.conversation_id);

    if (message.sender_type !== 'agent' || message.status !== 'failed') {
      throw new ForbiddenException('Only failed agent messages can be retried');
    }

    const { data: updated, error: updateError } = await this.supabase.client
      .from('messages')
      .update({ status: 'queued', error_message: null })
      .eq('id', messageId)
      .select('*')
      .single();

    if (updateError || !updated) throw updateError;

    const conversation = message.conversations as {
      customer_ref: string;
      channel: string;
    };

    await this.outboundQueue.add('send', {
      messageId: updated.id,
      conversationId: updated.conversation_id,
      idempotencyKey: updated.idempotency_key,
      channel: conversation.channel,
      recipientRef: conversation.customer_ref,
      text: updated.body,
      phoneNumberId: this.config.get('WHATSAPP_PHONE_NUMBER_ID'),
      accessToken:
        this.config.get<string>('WHATSAPP_ACCESS_TOKEN') ??
        this.config.get<string>('WHATSAPP_TOKEN'),
    });

    const formatted = formatMessage(updated);
    this.socketEvents.emitToConversation(
      updated.conversation_id,
      'message:status_update',
      formatted,
    );

    return { message: formatted };
  }

  async updateMessage(
    profile: Profile,
    messageId: string,
    body: { metadata?: Record<string, unknown> },
  ) {
    const { data: message, error } = await this.supabase.client
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .single();

    if (error || !message) {
      throw new NotFoundException('Message not found');
    }

    await this.access.assertAccess(profile, message.conversation_id);

    const metadata = {
      ...(message.metadata ?? {}),
      ...(body.metadata ?? {}),
    };

    const { data: updated, error: updateError } = await this.supabase.client
      .from('messages')
      .update({ metadata })
      .eq('id', messageId)
      .select('*')
      .single();

    if (updateError || !updated) throw updateError;

    return { message: formatMessage(updated) };
  }
}
