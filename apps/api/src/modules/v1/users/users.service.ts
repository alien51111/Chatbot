import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { ROLE_PERMISSIONS } from '../../../common/constants/permissions';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';
import { UserRole } from '../../../common/constants/roles';
import { UpdateUserRoleDto } from './dto/user.dto';

function formatMember(row: Record<string, unknown>) {
  const role = row.role as UserRole;
  return {
    id: row.profile_id,
    companyId: row.company_id,
    email: row.email,
    fullName: row.full_name,
    role,
    permissions: row.permissions ?? ROLE_PERMISSIONS[role],
    isActive: row.is_active,
    joinedAt: row.created_at,
  };
}

@Injectable()
export class UsersService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, query: PaginationQueryDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;

    let dbQuery = this.db
      .from('company_members')
      .select('*, profiles!inner(id, email, full_name)')
      .eq('company_id', scopedCompanyId)
      .eq('is_active', true)
      .range(offset, offset + limit - 1);

    const { data, error } = await dbQuery;
    if (error) throw error;

    const users = (data ?? []).map((row) =>
      formatMember({
        ...row,
        email: row.profiles?.email,
        full_name: row.profiles?.full_name,
      }),
    );

    return { users, limit, offset };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('company_members')
      .select('*, profiles!inner(id, email, full_name)')
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', id)
      .single();

    if (error || !data) throw new NotFoundException('User not found');

    return {
      user: formatMember({
        ...data,
        email: data.profiles?.email,
        full_name: data.profiles?.full_name,
      }),
    };
  }

  async updateRole(
    profile: Profile,
    id: string,
    dto: UpdateUserRoleDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('company_members')
      .update({
        role: dto.role,
        permissions: dto.permissions ?? null,
      })
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', id)
      .select('*, profiles!inner(id, email, full_name)')
      .single();

    if (error || !data) throw new NotFoundException('User not found');

    await this.db
      .from('profiles')
      .update({ role: dto.role })
      .eq('id', id);

    return {
      user: formatMember({
        ...data,
        email: data.profiles?.email,
        full_name: data.profiles?.full_name,
      }),
    };
  }
}
