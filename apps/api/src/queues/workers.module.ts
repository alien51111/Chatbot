import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { QueuesModule } from './queues.module';
import { InboundProcessor } from './inbound.processor';
import { OutboundProcessor } from './outbound.processor';
import { AiProcessor } from './ai.processor';
import { RedisLockService } from './redis-lock.service';
import { AlertsService } from '../common/alerts/alerts.service';
import { AutomationModule } from '../modules/v1/automation/automation.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { AiModule } from '../modules/v1/ai/ai.module';
import { IntegrationsModule } from '../modules/v1/integrations/integrations.module';
import { NotificationsModule } from '../modules/v1/notifications/notifications.module';

@Module({
  imports: [
    QueuesModule,
    ConfigModule,
    AutomationModule,
    ConversationsModule,
    AiModule,
    IntegrationsModule,
    NotificationsModule,
  ],
  providers: [
    InboundProcessor,
    OutboundProcessor,
    AiProcessor,
    RedisLockService,
    AlertsService,
  ],
})
export class WorkersModule {}
