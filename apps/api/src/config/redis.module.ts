import { Global, Inject, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { createFakeRedisClient } from './fake-redis.client';
import { isRedisEnabled } from './is-redis-enabled.util';
import { createRedisConnection } from './redis-config.util';
import { REDIS_CLIENT } from './redis.constants';
import { RedisThrottlerStorageService } from './redis-throttler-storage.service';
import { RedisRateLimitService } from '../queues/redis-rate-limit.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        if (!isRedisEnabled(config)) {
          new Logger('RedisModule').warn('Redis disabled — using in-memory fakes');
          return createFakeRedisClient();
        }
        return createRedisConnection(config, 'REDIS_CLIENT');
      },
    },
    RedisThrottlerStorageService,
    RedisRateLimitService,
  ],
  exports: [REDIS_CLIENT, RedisThrottlerStorageService, RedisRateLimitService],
})
export class RedisModule implements OnModuleDestroy {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }
}
