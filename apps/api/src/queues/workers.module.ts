import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { QueuesModule } from './queues.module';
import { InboundProcessor } from './inbound.processor';
import { OutboundProcessor } from './outbound.processor';
import { AiProcessor } from './ai.processor';
import { AutomationModule } from '../modules/v1/automation/automation.module';

@Module({
  imports: [QueuesModule, ConfigModule, AutomationModule],
  providers: [InboundProcessor, OutboundProcessor, AiProcessor],
})
export class WorkersModule {}
