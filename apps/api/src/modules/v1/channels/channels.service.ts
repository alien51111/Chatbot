import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import {
  CHANNEL_CONNECTION_STATUS,
  REALTIME_EVENTS,
} from '../../../common/constants/platform';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { SocketEventsService } from '../../../socket/socket-events.service';
import { ConnectChannelDto, UpdateChannelDto } from './dto/channel.dto';

function formatChannel(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    channel: row.channel,
    displayName: row.display_name,
    status: row.status,
    externalId: row.external_id,
    settings: row.settings ?? {},
    lastSyncAt: row.last_sync_at,
    connectedAt: row.connected_at,
    disconnectedAt: row.disconnected_at,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class ChannelsService extends TenantAwareService {
  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly socketEvents: SocketEventsService,
  ) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('channel_connections')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return { channels: (data ?? []).map(formatChannel) };
  }

  async connect(profile: Profile, dto: ConnectChannelDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('channel_connections')
      .insert({
        company_id: scopedCompanyId,
        channel: dto.channel,
        display_name: dto.displayName ?? dto.channel,
        status: CHANNEL_CONNECTION_STATUS.CONNECTING,
        credentials: dto.credentials ?? {},
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to connect channel');

    const connected = await this.db
      .from('channel_connections')
      .update({
        status: CHANNEL_CONNECTION_STATUS.CONNECTED,
        connected_at: new Date().toISOString(),
      })
      .eq('id', data.id)
      .select('*')
      .single();

    const channel = formatChannel(connected.data ?? data);
    this.socketEvents.emitToCompany?.(scopedCompanyId, REALTIME_EVENTS.CHANNEL_STATUS, channel);

    return { channel };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('channel_connections')
      .select('*')
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .single();

    if (error || !data) throw new NotFoundException('Channel not found');
    return { channel: formatChannel(data) };
  }

  async update(
    profile: Profile,
    id: string,
    dto: UpdateChannelDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const patch: Record<string, unknown> = {};
    if (dto.displayName) patch.display_name = dto.displayName;
    if (dto.settings) patch.settings = dto.settings;

    const { data, error } = await this.db
      .from('channel_connections')
      .update(patch)
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Channel not found');
    return { channel: formatChannel(data) };
  }

  async disconnect(profile: Profile, id: string, companyId?: string) {
    return this.setStatus(
      profile,
      id,
      CHANNEL_CONNECTION_STATUS.DISCONNECTED,
      companyId,
      { disconnected_at: new Date().toISOString() },
    );
  }

  async reconnect(profile: Profile, id: string, companyId?: string) {
    return this.setStatus(
      profile,
      id,
      CHANNEL_CONNECTION_STATUS.RECONNECTING,
      companyId,
    );
  }

  async sync(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('channel_connections')
      .update({
        status: CHANNEL_CONNECTION_STATUS.SYNCING,
        last_sync_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Channel not found');

    const synced = await this.db
      .from('channel_connections')
      .update({ status: CHANNEL_CONNECTION_STATUS.CONNECTED })
      .eq('id', id)
      .select('*')
      .single();

    return { channel: formatChannel(synced.data ?? data) };
  }

  async status(profile: Profile, id: string, companyId?: string) {
    return this.get(profile, id, companyId);
  }

  private async setStatus(
    profile: Profile,
    id: string,
    status: string,
    companyId?: string,
    extra: Record<string, unknown> = {},
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('channel_connections')
      .update({ status, ...extra })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Channel not found');

    const channel = formatChannel(data);
    this.socketEvents.emitToCompany?.(scopedCompanyId, REALTIME_EVENTS.CHANNEL_STATUS, channel);
    return { channel };
  }
}
