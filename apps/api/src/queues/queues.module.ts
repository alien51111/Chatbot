import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { resolveRedisUrl } from '../config/redis-config.util';
import { QUEUE_NAMES } from '../common/constants/roles';

const defaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
  removeOnFail: { age: 7 * 24 * 60 * 60, count: 5000 },
};

@Global()
@Module({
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
})
export class QueuesModule {}
