import { Global, Module } from '@nestjs/common';
import { ConversationAccessService } from './services/conversation-access.service';
import { TenantScopeService } from './services/tenant-scope.service';

@Global()
@Module({
  providers: [ConversationAccessService, TenantScopeService],
  exports: [ConversationAccessService, TenantScopeService],
})
export class CommonModule {}
