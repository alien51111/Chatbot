import { Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../config/supabase.service';
import { Profile } from '../common/types/profile.types';

@Injectable()
export class AuthService {
  constructor(private readonly supabase: SupabaseService) {}

  formatAuthUser(profile: Profile) {
    return {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      region: profile.region ?? null,
    };
  }

  getMe(profile: Profile) {
    return { user: this.formatAuthUser(profile) };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('refreshToken is required');
    }

    const { data, error } = await this.supabase.client.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session || !data.user) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const { data: profile, error: profileError } = await this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role, region, is_active')
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile?.is_active) {
      throw new UnauthorizedException('Profile not found or inactive');
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      user: this.formatAuthUser(profile as Profile),
    };
  }
}
