import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../config/redis.constants';

/**
 * Lightweight Redis mutex used to serialize queue processing per conversation.
 *
 * Locks carry a caller-supplied token and a TTL so a crashed worker can never
 * hold a lock forever, and release is token-checked so a worker can't release
 * a lock that a later worker re-acquired after the TTL expired.
 */
@Injectable()
export class RedisLockService {
  private readonly logger = new Logger(RedisLockService.name);

  private static readonly RELEASE_SCRIPT = `
    if redis.call('get', KEYS[1]) == ARGV[1] then
      return redis.call('del', KEYS[1])
    else
      return 0
    end`;

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  /** Attempt to acquire `lock:{key}`. Returns true only if newly acquired. */
  async acquire(key: string, token: string, ttlSeconds = 30): Promise<boolean> {
    const result = await this.client.set(
      `lock:${key}`,
      token,
      'EX',
      ttlSeconds,
      'NX',
    );
    return result === 'OK';
  }

  /** Release `lock:{key}` only if the stored token still matches ours. */
  async release(key: string, token: string): Promise<void> {
    try {
      await this.client.eval(RedisLockService.RELEASE_SCRIPT, 1, `lock:${key}`, token);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to release lock ${key}: ${message}`);
    }
  }

}
