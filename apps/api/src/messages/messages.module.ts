import { Module } from '@nestjs/common';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { QueuesModule } from '../queues/queues.module';
import { IntegrationsModule } from '../modules/v1/integrations/integrations.module';

@Module({
  imports: [QueuesModule, IntegrationsModule],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
