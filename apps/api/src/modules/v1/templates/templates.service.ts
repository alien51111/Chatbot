import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { CreateTemplateDto, UpdateTemplateDto } from './dto/template.dto';

function formatTemplate(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    name: row.name,
    body: row.body,
    channels: row.channels ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class TemplatesService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('message_templates')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return { templates: (data ?? []).map(formatTemplate) };
  }

  async create(profile: Profile, dto: CreateTemplateDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('message_templates')
      .insert({
        company_id: scopedCompanyId,
        name: dto.name,
        body: dto.body,
        channels: dto.channels ?? [],
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create template');
    return { template: formatTemplate(data) };
  }

  async update(
    profile: Profile,
    id: string,
    dto: UpdateTemplateDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('message_templates')
      .update({
        name: dto.name,
        body: dto.body,
        channels: dto.channels,
      })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Template not found');
    return { template: formatTemplate(data) };
  }
}
