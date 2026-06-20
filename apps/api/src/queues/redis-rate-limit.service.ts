import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';
import { GeminiApiError } from '../modules/v1/ai/gemini.util';
import { REDIS_CLIENT } from '../config/redis.constants';

const DEFAULT_AI_RATE_LIMIT_MAX = 10;
const DEFAULT_AI_RATE_LIMIT_WINDOW_SECONDS = 300;
const DEFAULT_GEMINI_GLOBAL_RPM_LIMIT = 60;

export type ConversationAiRateLimitResult = {
  allowed: boolean;
  count: number;
  max: number;
  windowSeconds: number;
};

@Injectable()
export class RedisRateLimitService {
  private readonly logger = new Logger(RedisRateLimitService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly config: ConfigService,
  ) {}

  private get aiRateLimitMax(): number {
    const raw = Number(this.config.get<string>('AI_RATE_LIMIT_MAX'));
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_AI_RATE_LIMIT_MAX;
  }

  private get aiRateLimitWindowSeconds(): number {
    const raw = Number(this.config.get<string>('AI_RATE_LIMIT_WINDOW_SECONDS'));
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_AI_RATE_LIMIT_WINDOW_SECONDS;
  }

  private get geminiGlobalRpmLimit(): number {
    const raw = Number(this.config.get<string>('GEMINI_GLOBAL_RPM_LIMIT'));
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_GEMINI_GLOBAL_RPM_LIMIT;
  }

  /**
   * Fixed-window counter per conversation. Separate from inbound/ai mutex locks.
   * Call before enqueueing an AI job for an inbound customer message.
   */
  async tryConsumeConversationAiSlot(
    conversationId: string,
  ): Promise<ConversationAiRateLimitResult> {
    const max = this.aiRateLimitMax;
    const windowSeconds = this.aiRateLimitWindowSeconds;
    const key = `ai:rate:conversation:${conversationId}`;

    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, windowSeconds);
    }

    return {
      allowed: count <= max,
      count,
      max,
      windowSeconds,
    };
  }

  /**
   * Global Gemini RPM guard — incremented immediately before each generateContent call.
   * Throws a non-retryable GeminiApiError when the minute bucket is full.
   */
  async acquireGeminiCallSlot(): Promise<void> {
    const limit = this.geminiGlobalRpmLimit;
    const bucket = Math.floor(Date.now() / 60_000);
    const key = `gemini:calls:${bucket}`;

    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, 120);
    }

    if (count > limit) {
      this.logger.warn(
        { bucket, count, limit },
        'Global Gemini RPM budget exceeded — skipping generateContent call',
      );
      throw new GeminiApiError(
        429,
        'Global Gemini RPM budget exceeded',
        false,
      );
    }
  }
}
