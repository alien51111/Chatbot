import { Module } from '@nestjs/common';
import { WhatsappWebhookController } from './whatsapp.webhook.controller';
import { MetaWebhookController } from './meta.webhook.controller';
import { WebhooksService } from './webhooks.service';
import { QueuesModule } from '../queues/queues.module';
import { IntegrationsModule } from '../modules/v1/integrations/integrations.module';

@Module({
  imports: [QueuesModule, IntegrationsModule],
  controllers: [WhatsappWebhookController, MetaWebhookController],
  providers: [WebhooksService],
})
export class WebhooksModule {}
