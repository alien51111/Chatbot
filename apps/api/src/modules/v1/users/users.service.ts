import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { SupabaseService } from '../../../config/supabase.service';
import { ROLE_PERMISSIONS } from '../../../common/constants/permissions';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { UserRole } from '../../../common/constants/roles';
import { InviteTokensService } from '../../../auth/invite-tokens.service';
import { RefreshTokenService } from '../../../auth/refresh-token.service';
import { EmailService } from '../../../email/email.service';
import { InviteUserDto, UpdateUserDto, UpdateUserRoleDto } from './dto/user.dto';
import { UsersListQueryDto } from './dto/users-list-query.dto';

const BCRYPT_ROUNDS = 12;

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
  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly inviteTokens: InviteTokensService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly email: EmailService,
  ) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, query: UsersListQueryDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;

    let membersQuery = this.db
      .from('company_members')
      .select('*, profiles!inner(id, email, full_name)')
      .eq('company_id', scopedCompanyId);

    if (!query.includeInactive) {
      membersQuery = membersQuery.eq('is_active', true);
    }

    const { data, error } = await membersQuery
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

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

  async update(profile: Profile, id: string, dto: UpdateUserDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data: member, error: memberError } = await this.db
      .from('company_members')
      .select('*, profiles!inner(id, email, full_name)')
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', id)
      .single();

    if (memberError || !member) throw new NotFoundException('User not found');

    const fullName = dto.fullName?.trim();
    const email = dto.email?.trim().toLowerCase();

    if (fullName || email) {
      const userPatch: Record<string, unknown> = {};
      if (fullName) userPatch.name = fullName;
      if (email) userPatch.email = email;

      const { error: userError } = await this.db.from('users').update(userPatch).eq('id', id);
      if (userError) throw new BadRequestException(userError.message);

      const profilePatch: Record<string, unknown> = {};
      if (fullName) profilePatch.full_name = fullName;
      if (email) profilePatch.email = email;

      const { error: profileError } = await this.db.from('profiles').update(profilePatch).eq('id', id);
      if (profileError) throw new BadRequestException(profileError.message);
    }

    if (dto.isActive !== undefined) {
      if (!dto.isActive) {
        return this.deactivate(profile, id, companyId);
      }
      await this.setMemberActive(scopedCompanyId, id, true);
    }

    return this.get(profile, id, companyId);
  }

  async deactivate(profile: Profile, id: string, companyId?: string) {
    if (profile.id === id) {
      throw new BadRequestException('You cannot remove yourself from the team');
    }

    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data: member, error: memberError } = await this.db
      .from('company_members')
      .select('profile_id, is_active')
      .eq('company_id', scopedCompanyId)
      .eq('profile_id', id)
      .single();

    if (memberError || !member) throw new NotFoundException('User not found');
    if (member.is_active === false) {
      return this.get(profile, id, companyId);
    }

    await this.setMemberActive(scopedCompanyId, id, false);
    await this.refreshTokens.revokeAllForUser(id);

    return this.get(profile, id, companyId);
  }

  private async setMemberActive(companyId: string, profileId: string, isActive: boolean) {
    const { error: activeError } = await this.db
      .from('company_members')
      .update({ is_active: isActive })
      .eq('company_id', companyId)
      .eq('profile_id', profileId);

    if (activeError) throw new BadRequestException(activeError.message);

    const { error: userError } = await this.db
      .from('users')
      .update({ status: isActive ? 'active' : 'inactive' })
      .eq('id', profileId);

    if (userError) throw new BadRequestException(userError.message);

    const { error: profileError } = await this.db
      .from('profiles')
      .update({ is_active: isActive })
      .eq('id', profileId);

    if (profileError) throw new BadRequestException(profileError.message);
  }

  async invite(profile: Profile, dto: InviteUserDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();

    const { data: existing } = await this.db
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS);
    const { data: user, error: userError } = await this.db
      .from('users')
      .insert({
        name: fullName,
        email,
        password_hash: passwordHash,
        role: dto.role,
        status: 'pending',
      })
      .select('id')
      .single();

    if (userError || !user) {
      throw new BadRequestException(userError?.message ?? 'Failed to invite user');
    }

    await this.db.from('profiles').upsert(
      {
        id: user.id,
        email,
        full_name: fullName,
        role: dto.role,
        is_active: false,
        company_id: scopedCompanyId,
      },
      { onConflict: 'id' },
    );

    const { error: memberError } = await this.db.from('company_members').insert({
      company_id: scopedCompanyId,
      profile_id: user.id,
      role: dto.role,
      is_active: true,
    });

    if (memberError) throw new BadRequestException(memberError.message);

    const inviteToken = await this.inviteTokens.create({
      userId: user.id,
      workspaceId: scopedCompanyId,
      purpose: 'invite',
    });

    const emailSent = await this.email.sendInviteEmail({
      to: email,
      token: inviteToken.token,
      fullName,
    });

    const result = await this.get(profile, user.id, companyId);
    return { ...result, emailSent };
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

    await this.db.from('profiles').update({ role: dto.role }).eq('id', id);
    await this.db.from('users').update({ role: dto.role }).eq('id', id);

    return {
      user: formatMember({
        ...data,
        email: data.profiles?.email,
        full_name: data.profiles?.full_name,
      }),
    };
  }
}
