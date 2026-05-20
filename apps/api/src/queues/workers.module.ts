import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { QueuesModule } from './queues.module';
import { InboundProcessor } from './inbound.processor';
import { OutboundProcessor } from './outbound.processor';
import { AiProcessor } from './ai.processor';

@Module({
  imports: [QueuesModule, ConfigModule],
  providers: [InboundProcessor, OutboundProcessor, AiProcessor],
})
export class WorkersModule {}
