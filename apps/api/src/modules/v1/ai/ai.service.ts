import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { UpsertAiConfigDto } from './dto/ai.dto';

function formatConfig(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    model: row.model,
    systemPrompt: row.system_prompt,
    enabled: row.enabled,
    settings: row.settings ?? {},
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class AiService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async getConfig(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('ai_configs')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .maybeSingle();

    if (error) throw error;
    return { config: data ? formatConfig(data) : null };
  }

  async upsertConfig(profile: Profile, dto: UpsertAiConfigDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('ai_configs')
      .upsert(
        {
          company_id: scopedCompanyId,
          model: dto.model ?? 'gemini-2.0-flash',
          system_prompt: dto.systemPrompt,
          enabled: dto.enabled ?? false,
          settings: dto.settings ?? {},
        },
        { onConflict: 'company_id' },
      )
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to save AI config');
    return { config: formatConfig(data) };
  }
}
