import { Module } from '@nestjs/common';
import { ConversationAccessService } from './services/conversation-access.service';

@Module({
  providers: [ConversationAccessService],
  exports: [ConversationAccessService],
})
export class CommonModule {}
