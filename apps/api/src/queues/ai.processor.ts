import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES } from '../common/constants/roles';
import { SocketEventsService } from '../socket/socket-events.service';

@Processor(QUEUE_NAMES.AI)
export class AiProcessor extends WorkerHost {
  private readonly logger = new Logger(AiProcessor.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  async process(job: Job<{ conversationId: string; messageId: string }>) {
    const workersEnabled = this.config.get('WORKERS_ENABLED', 'true') !== 'false';
    if (!workersEnabled) {
      return { skipped: true };
    }

    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      this.logger.warn('GEMINI_API_KEY not set — skipping AI job');
      return { skipped: true, reason: 'no_api_key' };
    }

    const { conversationId, messageId } = job.data;

    const { data: message } = await this.supabase.client
      .from('messages')
      .select('body')
      .eq('id', messageId)
      .single();

    const prompt = message?.body ?? '';

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const result = await response.json();
    const aiText =
      result.candidates?.[0]?.content?.parts?.[0]?.text ??
      'Sorry, I could not generate a response.';

    const { data: aiMessage } = await this.supabase.client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        channel: 'whatsapp',
        sender_type: 'ai',
        content_type: 'text',
        body: aiText,
        status: 'delivered',
        metadata: { sourceMessageId: messageId, draft: true },
      })
      .select('*')
      .single();

    this.socketEvents.emitToConversation(conversationId, 'ai:response_ready', {
      conversationId,
      messageId: aiMessage?.id,
      body: aiText,
      draft: true,
    });

    return { conversationId, aiMessageId: aiMessage?.id };
  }
}
