import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { resolveRedisUrl } from '../config/redis-config.util';
import { isRedisEnabled } from '../config/is-redis-enabled.util';
import { QUEUE_NAMES } from '../common/constants/roles';
import { createStubQueue } from './stub-queue';

const defaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
  removeOnFail: { age: 7 * 24 * 60 * 60, count: 5000 },
};

const QUEUE_NAME_LIST = [
  QUEUE_NAMES.INBOUND,
  QUEUE_NAMES.OUTBOUND,
  QUEUE_NAMES.AI,
] as const;

const redisEnabled = isRedisEnabled();

const stubQueueProviders = QUEUE_NAME_LIST.map((name) => ({
  provide: getQueueToken(name),
  useFactory: () => createStubQueue(name),
}));

const stubQueueExports = QUEUE_NAME_LIST.map((name) => getQueueToken(name));

@Global()
@Module(
  redisEnabled
    ? {
        imports: [
          BullModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
              connection: {
                url: resolveRedisUrl(config),
              },
            }),
          }),
          BullModule.registerQueue(
            { name: QUEUE_NAMES.INBOUND, defaultJobOptions },
            { name: QUEUE_NAMES.OUTBOUND, defaultJobOptions },
            { name: QUEUE_NAMES.AI, defaultJobOptions },
          ),
        ],
        exports: [BullModule],
      }
    : {
        providers: stubQueueProviders,
        exports: stubQueueExports,
      },
)
export class QueuesModule {}
