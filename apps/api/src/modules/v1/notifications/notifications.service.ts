import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { REALTIME_EVENTS } from '../../../common/constants/platform';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';
import { SocketEventsService } from '../../../socket/socket-events.service';

const NOTIFICATION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function notificationCutoffIso(): string {
  return new Date(Date.now() - NOTIFICATION_RETENTION_MS).toISOString();
}

function formatNotification(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    profileId: row.profile_id,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: row.metadata ?? {},
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

@Injectable()
export class NotificationsService extends TenantAwareService {
  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly socketEvents: SocketEventsService,
  ) {
    super(supabase, tenantScope);
  }

  async purgeExpired(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const cutoff = notificationCutoffIso();

    const { error } = await this.db
      .from('notifications')
      .delete()
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .lt('created_at', cutoff);

    if (error) throw error;
  }

  async list(profile: Profile, query: PaginationQueryDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const cutoff = notificationCutoffIso();

    await this.purgeExpired(profile, companyId);

    const { data, error } = await this.db
      .from('notifications')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .gte('created_at', cutoff)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return { notifications: (data ?? []).map(formatNotification), limit, offset };
  }

  async markAllRead(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const now = new Date().toISOString();

    const { error } = await this.db
      .from('notifications')
      .update({ read_at: now })
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .is('read_at', null);

    if (error) throw error;
    return { updated: true };
  }

  async markRead(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', profile.id)
      .select('*')
      .single();

    if (error) throw error;
    return { notification: data ? formatNotification(data) : null };
  }

  async createForProfile(
    companyId: string,
    profileId: string,
    payload: { type: string; title: string; body: string; metadata?: Record<string, unknown> },
  ) {
    const { data, error } = await this.db
      .from('notifications')
      .insert({
        company_id: companyId,
        profile_id: profileId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        metadata: payload.metadata ?? {},
      })
      .select('*')
      .single();

    if (error) throw error;
    const notification = formatNotification(data);
    this.socketEvents.emitToAgent(profileId, REALTIME_EVENTS.NOTIFICATION_NEW, notification);
    return notification;
  }
}
