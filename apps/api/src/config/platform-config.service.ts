import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_AI_BEHAVIOR } from '../modules/v1/settings/settings.types';
import {
  IntegrationChannel,
  OutboundChannelCredentials,
  WorkspaceIntegrationRow,
} from '../modules/v1/integrations/integration.types';

export type PlatformAiConfig = {
  enabled: boolean;
  apiKey?: string;
  model: string;
  temperature: number;
  maxTokens: number;
  suggestEscalation: boolean;
  useCustomerHistory: boolean;
};

@Injectable()
export class PlatformConfigService {
  constructor(private readonly config: ConfigService) {}

  getCompanyId(): string | undefined {
    return (
      this.config.get<string>('VITAS_COMPANY_ID')?.trim() ||
      this.config.get<string>('COMPANY_ID')?.trim() ||
      undefined
    );
  }

  getAiConfig(): PlatformAiConfig {
    const behaviorEscalate = this.config.get<string>('AI_SUGGEST_ESCALATION');
    const behaviorHistory = this.config.get<string>('AI_USE_CUSTOMER_HISTORY');

    return {
      enabled: this.parseBool(this.config.get<string>('AI_ENABLED'), true),
      apiKey:
        this.config.get<string>('GEMINI_API_KEY')?.trim() ||
        this.config.get<string>('GEMINI_KEY')?.trim() ||
        undefined,
      model:
        this.config.get<string>('GEMINI_MODEL')?.trim() ||
        this.config.get<string>('AI_MODEL')?.trim() ||
        'gemini-2.5-flash',
      temperature: this.parseNumber(this.config.get<string>('GEMINI_TEMPERATURE'), 0.7),
      maxTokens: this.parseNumber(this.config.get<string>('GEMINI_MAX_TOKENS'), 1024),
      suggestEscalation: this.parseBool(behaviorEscalate, DEFAULT_AI_BEHAVIOR.escalate),
      useCustomerHistory: this.parseBool(behaviorHistory, DEFAULT_AI_BEHAVIOR.history),
    };
  }

  getMetaAppSecret(): string | undefined {
    return this.config.get<string>('META_APP_SECRET')?.trim() || undefined;
  }

  getMetaVerifyToken(): string | undefined {
    return this.config.get<string>('META_VERIFY_TOKEN')?.trim() || undefined;
  }

  matchesVerifyToken(token: string): boolean {
    if (!token) return false;
    const expected = this.getMetaVerifyToken();
    return Boolean(expected && token === expected);
  }

  resolveAppSecret(): string | undefined {
    return this.getMetaAppSecret();
  }

  resolveOutboundCredentials(channel: string): OutboundChannelCredentials {
    if (channel === 'whatsapp') {
      return {
        phoneNumberId: this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID')?.trim(),
        accessToken:
          this.config.get<string>('WHATSAPP_ACCESS_TOKEN')?.trim() ||
          this.config.get<string>('WHATSAPP_TOKEN')?.trim(),
      };
    }

    if (channel === 'instagram') {
      return {
        accessToken:
          this.config.get<string>('INSTAGRAM_ACCESS_TOKEN')?.trim() ||
          this.config.get<string>('INSTAGRAM_PAGE_ACCESS_TOKEN')?.trim() ||
          this.config.get<string>('FACEBOOK_PAGE_ACCESS_TOKEN')?.trim(),
      };
    }

    return {
      accessToken: this.config.get<string>('FACEBOOK_PAGE_ACCESS_TOKEN')?.trim(),
    };
  }

  findByWhatsAppPhoneNumberId(phoneNumberId: string): WorkspaceIntegrationRow | null {
    const configuredId = this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID')?.trim();
    if (!configuredId || !phoneNumberId || configuredId !== phoneNumberId) {
      return null;
    }
    return this.syntheticIntegration('whatsapp');
  }

  findByFacebookPageId(pageId: string): WorkspaceIntegrationRow | null {
    const configuredId = this.config.get<string>('FACEBOOK_PAGE_ID')?.trim();
    if (!configuredId || !pageId || configuredId !== pageId) {
      return null;
    }
    return this.syntheticIntegration('facebook');
  }

  findByInstagramAccountId(igAccountId: string): WorkspaceIntegrationRow | null {
    const configuredId = this.config.get<string>('INSTAGRAM_ACCOUNT_ID')?.trim();
    if (!configuredId || !igAccountId || configuredId !== igAccountId) {
      return null;
    }
    return this.syntheticIntegration('instagram');
  }

  private syntheticIntegration(channel: IntegrationChannel): WorkspaceIntegrationRow | null {
    const companyId = this.getCompanyId();
    if (!companyId) return null;

    const now = new Date().toISOString();
    return {
      id: 'env',
      workspace_id: companyId,
      channel,
      credentials: {},
      is_connected: true,
      connected_at: now,
      created_at: now,
      updated_at: now,
    };
  }

  private parseBool(value: string | undefined, fallback: boolean): boolean {
    if (value === undefined || value === '') return fallback;
    return value === 'true' || value === '1' || value.toLowerCase() === 'yes';
  }

  private parseNumber(value: string | undefined, fallback: number): number {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
}
