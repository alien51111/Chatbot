import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { CreateCompanyDto, UpdateCompanyDto } from './dto/company.dto';

function formatCompany(row: Record<string, unknown>) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: row.plan,
    settings: row.settings ?? {},
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class CompaniesService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('companies')
      .select('*')
      .eq('id', scopedCompanyId)
      .eq('is_active', true);

    if (error) throw error;
    return { companies: (data ?? []).map(formatCompany) };
  }

  async create(profile: Profile, dto: CreateCompanyDto) {
    const slug =
      dto.slug ??
      dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const { data: company, error } = await this.db
      .from('companies')
      .insert({ name: dto.name, slug })
      .select('*')
      .single();

    if (error || !company) throw error ?? new Error('Failed to create company');

    await this.db.from('company_members').insert({
      company_id: company.id,
      profile_id: profile.id,
      role: profile.role,
      is_active: true,
    });

    await this.db
      .from('profiles')
      .update({ company_id: company.id })
      .eq('id', profile.id);

    return { company: formatCompany(company) };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('companies')
      .select('*')
      .eq('id', id)
      .eq('id', scopedCompanyId)
      .single();

    if (error || !data) throw new NotFoundException('Company not found');
    return { company: formatCompany(data) };
  }

  async update(
    profile: Profile,
    id: string,
    dto: UpdateCompanyDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    if (id !== scopedCompanyId) {
      throw new NotFoundException('Company not found');
    }

    const patch: Record<string, unknown> = {};
    if (dto.name) patch.name = dto.name;
    if (dto.plan) patch.plan = dto.plan;

    const { data, error } = await this.db
      .from('companies')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Company not found');
    return { company: formatCompany(data) };
  }
}
