import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { SupabaseService } from '../config/supabase.service';
import { Profile } from '../common/types/profile.types';
import { UserRole } from '../common/constants/roles';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  SetPasswordDto,
  UpdatePasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { JwtService } from './jwt.service';
import { RefreshTokenService } from './refresh-token.service';
import { TokenRevocationService } from './token-revocation.service';
import { InviteTokensService } from './invite-tokens.service';
import { EmailService } from '../email/email.service';
import { AuthUserRecord } from './user.types';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly profileCache = new Map<
    string,
    { profile: Profile; expiresAt: number }
  >();
  private readonly profileCacheTtlMs = 30_000;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly jwtService: JwtService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly tokenRevocation: TokenRevocationService,
    private readonly inviteTokens: InviteTokensService,
    private readonly email: EmailService,
  ) {}

  formatAuthUser(user: AuthUserRecord | Profile) {
    if ('password_hash' in user) {
      return {
        id: user.id,
        email: user.email,
        fullName: user.name,
        role: user.role,
        region: null,
        companyId: null,
      };
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      region: user.region ?? null,
      companyId: user.company_id ?? null,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const { data, error } = await this.supabase.client
      .from('users')
      .select('id, name, email, password_hash, role, status, created_at')
      .eq('email', this.normalizeEmail(email))
      .maybeSingle();

    if (error) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return (data as AuthUserRecord | null) ?? null;
  }

  private async findUserById(userId: string): Promise<AuthUserRecord | null> {
    const { data, error } = await this.supabase.client
      .from('users')
      .select('id, name, email, password_hash, role, status, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data as AuthUserRecord;
  }

  private async issueSession(user: AuthUserRecord) {
    const profile = await this.loadProfile(user.id, { skipCache: true });
    const access = this.jwtService.signAccess({
      userId: profile.id,
      role: profile.role,
      name: profile.full_name ?? user.name,
      email: profile.email,
    });
    const refresh = await this.refreshTokens.issue(user.id);

    return {
      accessToken: access.accessToken,
      expiresAt: access.expiresAt,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      user: this.formatAuthUser(profile),
    };
  }

  private invalidateProfileCache(userId: string) {
    this.profileCache.delete(userId);
  }

  private async resolveCompanyId(userId: string, profileCompanyId?: string | null) {
    if (profileCompanyId) return profileCompanyId;

    const { data: membership, error } = await this.supabase.client
      .from('company_members')
      .select('company_id')
      .eq('profile_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error?.code === 'PGRST205' || error?.code === '42P01') {
      return null;
    }
    if (error) throw error;

    const companyId = membership?.company_id ? String(membership.company_id) : null;
    return companyId;
  }

  async loadProfile(
    userId: string,
    options?: { skipCache?: boolean },
  ): Promise<Profile> {
    if (!options?.skipCache) {
      const cached = this.profileCache.get(userId);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.profile;
      }
    }

    const user = await this.findUserById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (user.status !== 'active') {
      throw new UnauthorizedException('Account is inactive');
    }

    const { data: profile } = await this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role, region, is_active, company_id')
      .eq('id', userId)
      .maybeSingle();

    if (profile?.is_active === false) {
      throw new UnauthorizedException('Account is inactive');
    }

    const companyId = await this.resolveCompanyId(userId, profile?.company_id ?? null);

    if (companyId && profile && !profile.company_id) {
      await this.supabase.client
        .from('profiles')
        .update({ company_id: companyId })
        .eq('id', userId)
        .then(({ error: profileError }) => {
          if (profileError) {
            console.warn(
              JSON.stringify({
                level: 'warn',
                msg: 'profile company_id backfill skipped',
                error: profileError.message,
              }),
            );
          }
        });
    }

    const resolved: Profile = {
      id: user.id,
      email: user.email,
      full_name: profile?.full_name ?? user.name,
      role: (profile?.role as UserRole | undefined) ?? user.role,
      region: profile?.region ?? null,
      is_active: user.status === 'active',
      company_id: companyId,
    };

    this.profileCache.set(userId, {
      profile: resolved,
      expiresAt: Date.now() + this.profileCacheTtlMs,
    });

    return resolved;
  }

  getMe(profile: Profile) {
    return { user: this.formatAuthUser(profile) };
  }

  async login(dto: LoginDto) {
    const user = await this.findUserByEmail(dto.email);

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueSession(user);
  }

  async register(dto: RegisterDto) {
    const email = this.normalizeEmail(dto.email);
    const existing = await this.findUserByEmail(email);
    if (existing) {
      throw new BadRequestException('Email is already registered');
    }

    const name = dto.fullName?.trim() || email.split('@')[0] || 'User';
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const { data: user, error } = await this.supabase.client
      .from('users')
      .insert({
        name,
        email,
        password_hash: passwordHash,
        role: 'agent',
        status: 'active',
      })
      .select('id, name, email, password_hash, role, status, created_at')
      .single();

    if (error || !user) {
      throw new BadRequestException(error?.message ?? 'Registration failed');
    }

    await this.supabase.client.from('profiles').upsert(
      {
        id: user.id,
        email: user.email,
        full_name: name,
        role: 'agent',
        is_active: true,
        ...(dto.companyId ? { company_id: dto.companyId } : {}),
      },
      { onConflict: 'id' },
    ).then(({ error: profileError }) => {
      if (profileError) {
        console.warn(JSON.stringify({ level: 'warn', msg: 'profiles upsert skipped', error: profileError.message }));
      }
    });

    if (dto.companyId) {
      await this.supabase.client.from('company_members').insert({
        company_id: dto.companyId,
        profile_id: user.id,
        role: 'agent',
        is_active: true,
      });
    }

    return this.issueSession(user as AuthUserRecord);
  }

  async logout(accessToken: string, refreshToken?: string) {
    if (accessToken && !this.tokenRevocation.isRevoked(accessToken)) {
      const decoded = jwt.decode(accessToken);
      const expiresAt =
        typeof decoded === 'object' && decoded && 'exp' in decoded && decoded.exp
          ? Number(decoded.exp)
          : Math.floor(Date.now() / 1000) + 60;
      this.tokenRevocation.revoke(accessToken, expiresAt);
    }

    if (refreshToken) {
      await this.refreshTokens.revoke(refreshToken);
    }

    return { success: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = this.normalizeEmail(dto.email);
    const user = await this.findUserByEmail(email);

    if (user && user.status === 'active') {
      const resetToken = await this.inviteTokens.create({
        userId: user.id,
        purpose: 'password_reset',
      });

      await this.email.sendPasswordResetEmail({
        to: email,
        token: resetToken.token,
      });
    }

    return {
      message: 'If the email exists, a password reset link has been sent.',
    };
  }

  async setPassword(dto: SetPasswordDto) {
    const tokenRow = await this.inviteTokens.validate(dto.token, 'invite');

    const user = await this.findUserById(tokenRow.user_id);
    if (!user || user.status !== 'pending') {
      throw new BadRequestException('Invalid or expired token');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const { error: userError } = await this.supabase.client
      .from('users')
      .update({ password_hash: passwordHash, status: 'active' })
      .eq('id', user.id);

    if (userError) throw new BadRequestException(userError.message);

    await this.supabase.client
      .from('profiles')
      .update({ is_active: true })
      .eq('id', user.id);

    await this.inviteTokens.markUsed(dto.token);
    this.invalidateProfileCache(user.id);

    return { message: 'Password set successfully. You can now log in.' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenRow = await this.inviteTokens.validate(dto.token, 'password_reset');

    const user = await this.findUserById(tokenRow.user_id);
    if (!user || user.status !== 'active') {
      throw new BadRequestException('Invalid or expired token');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const { error } = await this.supabase.client
      .from('users')
      .update({ password_hash: passwordHash })
      .eq('id', user.id);

    if (error) throw new BadRequestException(error.message);

    await this.inviteTokens.markUsed(dto.token);
    this.invalidateProfileCache(user.id);

    return { message: 'Password reset successfully. You can now log in.' };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const { userId, refresh: rotated } = await this.refreshTokens.rotate(refreshToken);
    const user = await this.findUserById(userId);

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('Account is inactive');
    }

    const profile = await this.loadProfile(userId);
    const access = this.jwtService.signAccess({
      userId: profile.id,
      role: profile.role,
      name: profile.full_name ?? user.name,
      email: profile.email,
    });

    return {
      accessToken: access.accessToken,
      expiresAt: access.expiresAt,
      refreshToken: rotated.token,
      refreshExpiresAt: rotated.expiresAt,
      user: this.formatAuthUser(profile),
    };
  }

  async updateProfile(profile: Profile, dto: UpdateProfileDto) {
    const fullName = dto.fullName?.trim();
    const email = dto.email ? this.normalizeEmail(dto.email) : undefined;

    if (!fullName && !email) {
      throw new BadRequestException('Nothing to update');
    }

    if (email && email !== profile.email) {
      const existing = await this.findUserByEmail(email);
      if (existing && existing.id !== profile.id) {
        throw new ConflictException('Email is already in use');
      }
    }

    const userPatch: Record<string, unknown> = {};
    if (fullName) userPatch.name = fullName;
    if (email) userPatch.email = email;

    if (Object.keys(userPatch).length > 0) {
      const { error: userError } = await this.supabase.client
        .from('users')
        .update(userPatch)
        .eq('id', profile.id);

      if (userError) throw new BadRequestException(userError.message);
    }

    const profilePatch: Record<string, unknown> = {};
    if (fullName) profilePatch.full_name = fullName;
    if (email) profilePatch.email = email;

    if (Object.keys(profilePatch).length > 0) {
      await this.supabase.client.from('profiles').upsert(
        {
          id: profile.id,
          email: email ?? profile.email,
          full_name: fullName ?? profile.full_name,
          role: profile.role,
          is_active: profile.is_active,
          company_id: profile.company_id,
        },
        { onConflict: 'id' },
      );
    }

    this.invalidateProfileCache(profile.id);
    const updated = await this.loadProfile(profile.id, { skipCache: true });
    return { user: this.formatAuthUser(updated) };
  }

  async updatePassword(profile: Profile, dto: UpdatePasswordDto) {
    const user = await this.findUserById(profile.id);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.password_hash);
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    const { error } = await this.supabase.client
      .from('users')
      .update({ password_hash: passwordHash })
      .eq('id', profile.id);

    if (error) throw new BadRequestException(error.message);

    return { message: 'Password updated successfully' };
  }
}
