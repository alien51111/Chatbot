import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

const logger = new Logger('RedisConfig');
const loggedErrors = new Map<string, number>();
const ERROR_LOG_INTERVAL_MS = 30_000;

export function resolveRedisUrl(config: ConfigService): string {
  const raw = config.get<string>('REDIS_URL')?.trim();
  const resolved = normalizeRedisUrl(raw);

  if (process.env.NODE_ENV !== 'production' && resolved.includes('upstash.io')) {
    logger.warn(
      'Upstash REDIS_URL detected in dev — BullMQ worker polling consumes daily quota quickly. ' +
        'Prefer local Redis (empty REDIS_URL + docker compose up redis -d) for everyday development.',
    );
  }

  return resolved;
}

function normalizeRedisUrl(raw: string | undefined): string {
  if (!raw) {
    return 'redis://127.0.0.1:6379';
  }

  if (raw.includes('redis-cli') || raw.startsWith('redis-cli')) {
    const embedded = raw.match(/(rediss?:\/\/[^\s]+)/)?.[1];
    if (embedded) {
      logger.warn(
        'REDIS_URL looks like a redis-cli command — extracted the URL. ' +
          'Set REDIS_URL to the URL only, e.g. rediss://default:TOKEN@host.upstash.io:6379',
      );
      return embedded.replace(/^redis:\/\//, 'rediss://');
    }

    throw new Error(
      'REDIS_URL looks like a redis-cli command. Copy the Upstash "Redis URL" value only ' +
        '(rediss://default:TOKEN@....upstash.io:6379), not the redis-cli example.',
    );
  }

  return raw;
}

export function attachRedisErrorHandler(client: Redis, label: string): void {
  client.on('error', (error: Error) => {
    const message = error.message;
    const now = Date.now();
    const lastLogged = loggedErrors.get(message) ?? 0;

    if (now - lastLogged < ERROR_LOG_INTERVAL_MS) {
      return;
    }

    loggedErrors.set(message, now);
    logger.warn(`[${label}] Redis error: ${message}`);
  });
}

export function createRedisConnection(
  config: ConfigService,
  label: string,
): Redis {
  const client = new Redis(resolveRedisUrl(config), {
    maxRetriesPerRequest: null,
  });
  attachRedisErrorHandler(client, label);
  return client;
}
