import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';

@Injectable()
export class AnalyticsService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async overview(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const [conversations, messages, contacts, channels] = await Promise.all([
      this.db
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId),
      this.db
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId),
      this.db
        .from('contacts')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId),
      this.db
        .from('channel_connections')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scopedCompanyId)
        .eq('status', 'connected'),
    ]);

    return {
      overview: {
        conversations: conversations.count ?? 0,
        messages: messages.count ?? 0,
        contacts: contacts.count ?? 0,
        connectedChannels: channels.count ?? 0,
      },
    };
  }

  async conversationsReport(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('conversations')
      .select('status, channel')
      .eq('company_id', scopedCompanyId);

    if (error) throw error;

    const byStatus: Record<string, number> = {};
    const byChannel: Record<string, number> = {};

    for (const row of data ?? []) {
      byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
      byChannel[row.channel] = (byChannel[row.channel] ?? 0) + 1;
    }

    return { byStatus, byChannel };
  }
}
