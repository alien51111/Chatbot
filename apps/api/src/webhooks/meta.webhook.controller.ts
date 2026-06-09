import {
  Controller,
  ForbiddenException,
  Get,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '../common/decorators/throttle.decorator';
import { RawBodyRequest } from '../common/types/raw-body.types';
import { Public } from '../common/decorators/roles.decorator';
import { IntegrationsService } from '../modules/v1/integrations/integrations.service';
import { WebhooksService } from './webhooks.service';

@Controller('webhooks/meta')
@Public()
export class MetaWebhookController {
  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly integrations: IntegrationsService,
  ) {}

  @Get()
  async verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const channels = ['facebook', 'instagram'] as const;
    if (mode === 'subscribe') {
      for (const channel of channels) {
        if (await this.integrations.matchesVerifyToken(channel, token)) {
          return challenge;
        }
      }
    }
    throw new ForbiddenException('Verification failed');
  }

  @Post()
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  async handle(@Req() req: RawBodyRequest) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body));
    const signature = req.headers['x-hub-signature-256'] as string | undefined;

    const integration = await this.webhooksService.resolveMetaIntegration(req.body);
    const appSecret = this.integrations.resolveAppSecret(integration);

    if (!this.webhooksService.verifySignature(rawBody, signature, appSecret)) {
      throw new ForbiddenException('Invalid webhook signature');
    }

    await this.webhooksService.handleMetaPayload(req.body, integration);
    return { status: 'ok' };
  }
}
