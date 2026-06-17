import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { QueuesModule } from '../queues/queues.module';
import { IntegrationsModule } from '../modules/v1/integrations/integrations.module';
import { NotificationsModule } from '../modules/v1/notifications/notifications.module';
import { LeadsModule } from '../leads/leads.module';

@Module({
  imports: [QueuesModule, IntegrationsModule, NotificationsModule, LeadsModule],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
