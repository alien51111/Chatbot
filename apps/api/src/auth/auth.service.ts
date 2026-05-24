import {
  BadRequestException,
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
} from './dto/auth.dto';
import { JwtService } from './jwt.service';
import { RefreshTokenService } from './refresh-token.service';
import { TokenRevocationService } from './token-revocation.service';
import { AuthUserRecord } from './user.types';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly jwtService: JwtService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly tokenRevocation: TokenRevocationService,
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
    const access = this.jwtService.signAccess({
      userId: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    });
    const refresh = await this.refreshTokens.issue(user.id);

    return {
      accessToken: access.accessToken,
      expiresAt: access.expiresAt,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      user: this.formatAuthUser(user),
    };
  }

  async loadProfile(userId: string): Promise<Profile> {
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

    return {
      id: user.id,
      email: user.email,
      full_name: profile?.full_name ?? user.name,
      role: (profile?.role as UserRole | undefined) ?? user.role,
      region: profile?.region ?? null,
      is_active: user.status === 'active',
      company_id: profile?.company_id ?? null,
    };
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

  async forgotPassword(_dto: ForgotPasswordDto) {
    return {
      message: 'If the email exists, a password reset link has been sent.',
    };
  }

  async resetPassword(_dto: ResetPasswordDto) {
    throw new BadRequestException('Password reset is not enabled yet.');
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
}
