import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { QueuesModule } from '../queues/queues.module';
import { IntegrationsModule } from '../modules/v1/integrations/integrations.module';
import { NotificationsModule } from '../modules/v1/notifications/notifications.module';

@Module({
  imports: [QueuesModule, IntegrationsModule, NotificationsModule],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
