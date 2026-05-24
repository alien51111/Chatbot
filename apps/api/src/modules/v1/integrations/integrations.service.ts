import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { isMissingRelationError } from '../../../common/helpers/supabase-errors';
import { Profile } from '../../../common/types/profile.types';
import {
  INTEGRATION_CHANNELS,
  IntegrationChannel,
  OutboundChannelCredentials,
  WorkspaceIntegrationRow,
  maskCredentials,
  mergeCredentials,
} from './integration.types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { verifyPhoneNumber } = require('../../../utils/metaApi');

const META_API_VERSION = process.env.META_API_VERSION ?? 'v21.0';
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

function formatIntegration(row: WorkspaceIntegrationRow) {
  const credentials = (row.credentials ?? {}) as Record<string, unknown>;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    channel: row.channel,
    credentials: maskCredentials(credentials),
    isConnected: row.is_connected,
    connectedAt: row.connected_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function emptyIntegration(workspaceId: string, channel: IntegrationChannel) {
  return {
    id: null,
    workspaceId,
    channel,
    credentials: {},
    isConnected: false,
    connectedAt: null,
    createdAt: null,
    updatedAt: null,
  };
}

function trimCredentials(credentials: Record<string, string>): Record<string, string> {
  const trimmed: Record<string, string> = {};
  for (const [key, value] of Object.entries(credentials)) {
    if (typeof value === 'string') {
      const next = value.trim();
      if (next) trimmed[key] = next;
    }
  }
  return trimmed;
}

@Injectable()
export class IntegrationsService extends TenantAwareService {
  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly config: ConfigService,
  ) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('workspace_integrations')
      .select('*')
      .eq('workspace_id', scopedCompanyId)
      .order('channel', { ascending: true });

    if (error) {
      if (isMissingRelationError(error)) {
        throw new BadRequestException(
          'Integrations table is missing. Run apps/api/schema-integrations.sql in Supabase.',
        );
      }
      throw error;
    }

    const rows = (data ?? []) as WorkspaceIntegrationRow[];
    const byChannel = new Map(rows.map((row) => [row.channel, row]));

    const integrations = INTEGRATION_CHANNELS.map((channel) => {
      const row = byChannel.get(channel);
      if (row) return formatIntegration(row);
      return emptyIntegration(scopedCompanyId, channel);
    });

    return { integrations };
  }

  async save(
    profile: Profile,
    channel: string,
    credentials: Record<string, string>,
    companyId?: string,
  ) {
    this.assertChannel(channel);
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data: existing, error: existingError } = await this.db
      .from('workspace_integrations')
      .select('*')
      .eq('workspace_id', scopedCompanyId)
      .eq('channel', channel)
      .maybeSingle();

    if (existingError && !isMissingRelationError(existingError)) {
      throw existingError;
    }
    if (existingError && isMissingRelationError(existingError)) {
      throw new BadRequestException(
        'Integrations table is missing. Run apps/api/schema-integrations.sql in Supabase.',
      );
    }

    const merged = mergeCredentials(
      ((existing?.credentials ?? {}) as Record<string, unknown>),
      trimCredentials(credentials),
    );

    this.assertRequiredCredentials(channel as IntegrationChannel, merged);

    const { data, error } = await this.db
      .from('workspace_integrations')
      .upsert(
        {
          workspace_id: scopedCompanyId,
          channel,
          credentials: merged,
          is_connected: false,
          connected_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id,channel' },
      )
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to save integration');

    return { integration: formatIntegration(data as WorkspaceIntegrationRow) };
  }

  async test(profile: Profile, channel: string, companyId?: string) {
    this.assertChannel(channel);
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const row = await this.getRow(scopedCompanyId, channel as IntegrationChannel);
    const credentials = row.credentials as Record<string, string>;

    const result = await this.verifyConnectivity(channel as IntegrationChannel, credentials);

    const { data, error } = await this.db
      .from('workspace_integrations')
      .update({
        is_connected: true,
        connected_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id)
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to update integration status');

    return {
      ok: true,
      integration: formatIntegration(data as WorkspaceIntegrationRow),
      details: result,
    };
  }

  async disconnect(profile: Profile, channel: string, companyId?: string) {
    this.assertChannel(channel);
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('workspace_integrations')
      .update({
        credentials: {},
        is_connected: false,
        connected_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('workspace_id', scopedCompanyId)
      .eq('channel', channel)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return { integration: emptyIntegration(scopedCompanyId, channel as IntegrationChannel) };
    }

    return { integration: formatIntegration(data as WorkspaceIntegrationRow) };
  }

  async resolveOutboundCredentials(
    workspaceId: string | null | undefined,
    channel: string,
  ): Promise<OutboundChannelCredentials> {
    const fallback = this.envOutboundCredentials(channel);

    if (!workspaceId) return fallback;

    const { data } = await this.db
      .from('workspace_integrations')
      .select('credentials, is_connected')
      .eq('workspace_id', workspaceId)
      .eq('channel', channel)
      .eq('is_connected', true)
      .maybeSingle();

    if (!data?.credentials) return fallback;

    const creds = data.credentials as Record<string, string>;

    if (channel === 'whatsapp') {
      const phoneNumberId = creds.phoneNumberId?.trim();
      const accessToken = creds.accessToken?.trim();
      if (phoneNumberId && accessToken) {
        return { phoneNumberId, accessToken };
      }
    }

    if (channel === 'facebook' || channel === 'instagram') {
      const accessToken = creds.pageAccessToken?.trim();
      if (accessToken) {
        return { accessToken };
      }
    }

    return fallback;
  }

  async matchesVerifyToken(channel: IntegrationChannel, token: string): Promise<boolean> {
    if (!token) return false;

    const { data } = await this.db
      .from('workspace_integrations')
      .select('credentials')
      .eq('channel', channel);

    const matched = (data ?? []).some((row) => {
      const creds = (row.credentials ?? {}) as Record<string, string>;
      return creds.webhookVerifyToken === token;
    });

    if (matched) return true;

    const fallback = this.config.get<string>('META_VERIFY_TOKEN');
    return Boolean(fallback && token === fallback);
  }

  async findByWhatsAppPhoneNumberId(phoneNumberId: string) {
    if (!phoneNumberId) return null;

    const { data } = await this.db
      .from('workspace_integrations')
      .select('*')
      .eq('channel', 'whatsapp')
      .eq('is_connected', true)
      .eq('credentials->>phoneNumberId', phoneNumberId)
      .maybeSingle();

    return (data as WorkspaceIntegrationRow | null) ?? null;
  }

  async findByFacebookPageId(pageId: string) {
    if (!pageId) return null;

    const { data } = await this.db
      .from('workspace_integrations')
      .select('*')
      .eq('channel', 'facebook')
      .eq('is_connected', true)
      .eq('credentials->>pageId', pageId)
      .maybeSingle();

    return (data as WorkspaceIntegrationRow | null) ?? null;
  }

  async findByInstagramAccountId(igAccountId: string) {
    if (!igAccountId) return null;

    const { data } = await this.db
      .from('workspace_integrations')
      .select('*')
      .eq('channel', 'instagram')
      .eq('is_connected', true)
      .eq('credentials->>igAccountId', igAccountId)
      .maybeSingle();

    return (data as WorkspaceIntegrationRow | null) ?? null;
  }

  resolveAppSecret(integration: WorkspaceIntegrationRow | null): string | undefined {
    const creds = (integration?.credentials ?? {}) as Record<string, string>;
    if (creds.appSecret?.trim()) return creds.appSecret.trim();
    return this.config.get<string>('META_APP_SECRET');
  }

  private envOutboundCredentials(channel: string): OutboundChannelCredentials {
    if (channel === 'whatsapp') {
      return {
        phoneNumberId: this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID'),
        accessToken:
          this.config.get<string>('WHATSAPP_ACCESS_TOKEN') ??
          this.config.get<string>('WHATSAPP_TOKEN'),
      };
    }

    return {
      accessToken:
        this.config.get<string>('FACEBOOK_PAGE_ACCESS_TOKEN') ??
        this.config.get<string>('INSTAGRAM_ACCESS_TOKEN') ??
        this.config.get<string>('WHATSAPP_ACCESS_TOKEN') ??
        this.config.get<string>('WHATSAPP_TOKEN'),
    };
  }

  private async getRow(workspaceId: string, channel: IntegrationChannel) {
    const { data, error } = await this.db
      .from('workspace_integrations')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('channel', channel)
      .single();

    if (error || !data) {
      throw new NotFoundException(
        `No ${channel} integration configured. Save your credentials first, then test the connection.`,
      );
    }

    return data as WorkspaceIntegrationRow;
  }

  private assertChannel(channel: string): asserts channel is IntegrationChannel {
    if (!INTEGRATION_CHANNELS.includes(channel as IntegrationChannel)) {
      throw new BadRequestException(`Invalid channel: ${channel}`);
    }
  }

  private assertRequiredCredentials(
    channel: IntegrationChannel,
    credentials: Record<string, unknown>,
  ) {
    const asString = (key: string) =>
      typeof credentials[key] === 'string' ? credentials[key].trim() : '';

    switch (channel) {
      case 'whatsapp':
        if (!asString('phoneNumberId') || !asString('accessToken') || !asString('webhookVerifyToken')) {
          throw new BadRequestException(
            'Phone Number ID, Access Token, and Webhook Verify Token are required for WhatsApp.',
          );
        }
        break;
      case 'facebook':
        if (!asString('pageId') || !asString('pageAccessToken') || !asString('webhookVerifyToken')) {
          throw new BadRequestException(
            'Page ID, Page Access Token, and Webhook Verify Token are required for Facebook.',
          );
        }
        break;
      case 'instagram':
        if (!asString('igAccountId') || !asString('pageAccessToken') || !asString('webhookVerifyToken')) {
          throw new BadRequestException(
            'Instagram Account ID, Page Access Token, and Webhook Verify Token are required for Instagram.',
          );
        }
        break;
      default:
        break;
    }
  }

  private async verifyConnectivity(
    channel: IntegrationChannel,
    credentials: Record<string, string>,
  ): Promise<Record<string, unknown>> {
    switch (channel) {
      case 'whatsapp': {
        const phoneNumberId = credentials.phoneNumberId?.trim();
        const accessToken = credentials.accessToken?.trim();
        if (!phoneNumberId || !accessToken) {
          throw new BadRequestException('Phone Number ID and Access Token are required');
        }
        try {
          return await verifyPhoneNumber({ phoneNumberId, accessToken });
        } catch (error) {
          throw new BadRequestException(this.errorMessage(error, 'WhatsApp connection test failed'));
        }
      }
      case 'facebook': {
        const pageId = credentials.pageId?.trim();
        const pageAccessToken = credentials.pageAccessToken?.trim();
        if (!pageId || !pageAccessToken) {
          throw new BadRequestException('Page ID and Page Access Token are required');
        }
        return this.fetchGraphNode(pageId, pageAccessToken, 'id,name');
      }
      case 'instagram': {
        const igAccountId = credentials.igAccountId?.trim();
        const pageAccessToken = credentials.pageAccessToken?.trim();
        if (!igAccountId || !pageAccessToken) {
          throw new BadRequestException('IG Account ID and Page Access Token are required');
        }
        return this.fetchGraphNode(igAccountId, pageAccessToken, 'id,username,name');
      }
      case 'website':
        return { ok: true };
      default:
        throw new BadRequestException(`Unsupported channel: ${channel}`);
    }
  }

  private async fetchGraphNode(id: string, accessToken: string, fields: string) {
    const url = `${META_API_BASE}/${id}?fields=${fields}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      let message = `Meta API error: ${response.status}`;
      try {
        const body = await response.json();
        if (body.error?.message) message = body.error.message;
      } catch {
        // keep fallback
      }
      throw new BadRequestException(message);
    }

    return response.json();
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message.trim()) return error.message.trim();
    return fallback;
  }
}
