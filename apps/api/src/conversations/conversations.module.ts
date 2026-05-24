import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { QueuesModule } from '../queues/queues.module';
import { IntegrationsModule } from '../modules/v1/integrations/integrations.module';

@Module({
  imports: [QueuesModule, IntegrationsModule],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
