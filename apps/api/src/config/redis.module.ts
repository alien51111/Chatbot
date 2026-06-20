import { Global, Inject, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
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
      useFactory: (config: ConfigService) =>
        createRedisConnection(config, 'REDIS_CLIENT'),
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
