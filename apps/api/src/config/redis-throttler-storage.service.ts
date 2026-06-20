import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import { ThrottlerStorage } from '@nestjs/throttler/dist/throttler-storage.interface';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

/**
 * Redis-backed throttler storage so HTTP rate limits are shared across
 * all Railway replicas (in-memory storage is per-process only).
 */
@Injectable()
export class RedisThrottlerStorageService implements ThrottlerStorage, OnModuleDestroy {
  private readonly keyPrefix = 'throttler:';

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const hitsKey = `${this.keyPrefix}${throttlerName}:${key}:hits`;
    const blockKey = `${this.keyPrefix}${throttlerName}:${key}:block`;

    const blockTtlMs = await this.redis.pttl(blockKey);
    if (blockTtlMs > 0) {
      const hitsRaw = await this.redis.get(hitsKey);
      return {
        totalHits: Number.parseInt(hitsRaw ?? '0', 10) || 0,
        timeToExpire: Math.max(0, Math.ceil((await this.redis.pttl(hitsKey)) / 1000)),
        isBlocked: true,
        timeToBlockExpire: Math.max(0, Math.ceil(blockTtlMs / 1000)),
      };
    }

    const hits = await this.redis.incr(hitsKey);
    if (hits === 1) {
      await this.redis.pexpire(hitsKey, ttl);
    }

    let timeToExpire = Math.ceil((await this.redis.pttl(hitsKey)) / 1000);
    if (timeToExpire < 0) {
      await this.redis.pexpire(hitsKey, ttl);
      timeToExpire = Math.ceil(ttl / 1000);
    }

    let isBlocked = false;
    let timeToBlockExpire = 0;

    if (hits > limit) {
      isBlocked = true;
      await this.redis.set(blockKey, '1', 'PX', blockDuration > 0 ? blockDuration : ttl);
      timeToBlockExpire = Math.ceil((blockDuration > 0 ? blockDuration : ttl) / 1000);
    }

    return {
      totalHits: hits,
      timeToExpire: Math.max(0, timeToExpire),
      isBlocked,
      timeToBlockExpire,
    };
  }

  async onModuleDestroy(): Promise<void> {
    // Shared client lifecycle is owned by RedisModule.
  }
}
