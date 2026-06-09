import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';
import { CreateContactDto, UpdateContactDto } from './dto/contact.dto';

function formatContact(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class ContactsService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, query: PaginationQueryDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;

    let dbQuery = this.db
      .from('contacts')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });

    if (query.search) {
      dbQuery = dbQuery.or(
        `name.ilike.%${query.search}%,phone.ilike.%${query.search}%,email.ilike.%${query.search}%`,
      );
    }

    const { data, error } = await dbQuery;
    if (error) throw error;
    return { contacts: (data ?? []).map(formatContact), limit, offset };
  }

  async create(profile: Profile, dto: CreateContactDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('contacts')
      .insert({
        company_id: scopedCompanyId,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        metadata: dto.metadata ?? {},
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create contact');
    return { contact: formatContact(data) };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('contacts')
      .select('*')
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .single();

    if (error || !data) throw new NotFoundException('Contact not found');
    return { contact: formatContact(data) };
  }

  async update(
    profile: Profile,
    id: string,
    dto: UpdateContactDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('contacts')
      .update({
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        metadata: dto.metadata,
      })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Contact not found');
    return { contact: formatContact(data) };
  }
}
