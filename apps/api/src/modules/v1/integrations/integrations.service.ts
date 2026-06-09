import { Injectable } from '@nestjs/common';
import { PlatformConfigService } from '../../../config/platform-config.service';
import {
  IntegrationChannel,
  OutboundChannelCredentials,
  WorkspaceIntegrationRow,
} from './integration.types';

@Injectable()
export class IntegrationsService {
  constructor(private readonly platformConfig: PlatformConfigService) {}

  async resolveOutboundCredentials(
    _workspaceId: string | null | undefined,
    channel: string,
  ): Promise<OutboundChannelCredentials> {
    return this.platformConfig.resolveOutboundCredentials(channel);
  }

  async matchesVerifyToken(_channel: IntegrationChannel, token: string): Promise<boolean> {
    return this.platformConfig.matchesVerifyToken(token);
  }

  async findByWhatsAppPhoneNumberId(phoneNumberId: string): Promise<WorkspaceIntegrationRow | null> {
    return this.platformConfig.findByWhatsAppPhoneNumberId(phoneNumberId);
  }

  async findByFacebookPageId(pageId: string): Promise<WorkspaceIntegrationRow | null> {
    return this.platformConfig.findByFacebookPageId(pageId);
  }

  async findByInstagramAccountId(igAccountId: string): Promise<WorkspaceIntegrationRow | null> {
    return this.platformConfig.findByInstagramAccountId(igAccountId);
  }

  resolveAppSecret(_integration: WorkspaceIntegrationRow | null): string | undefined {
    return this.platformConfig.resolveAppSecret();
  }
}
