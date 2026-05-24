import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { SupabaseService } from '../config/supabase.service';

export interface IssuedRefreshToken {
  token: string;
  expiresAt: number;
}

interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

@Injectable()
export class RefreshTokenService {
  private readonly expiresDays: number;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {
    this.expiresDays = Number(
      this.config.get<string>('REFRESH_TOKEN_EXPIRES_DAYS') ?? '365',
    );
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async issue(userId: string): Promise<IssuedRefreshToken> {
    const token = randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + this.expiresDays * 24 * 60 * 60 * 1000);

    const { error } = await this.supabase.client.from('refresh_tokens').insert({
      user_id: userId,
      token_hash: tokenHash,
      expires_at: expiresAt.toISOString(),
    });

    if (error) {
      throw new UnauthorizedException('Unable to create session');
    }

    return {
      token,
      expiresAt: Math.floor(expiresAt.getTime() / 1000),
    };
  }

  private async findActiveRow(token: string): Promise<RefreshTokenRow | null> {
    const tokenHash = this.hashToken(token);
    const { data, error } = await this.supabase.client
      .from('refresh_tokens')
      .select('id, user_id, token_hash, expires_at, revoked_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error || !data) return null;
    return data as RefreshTokenRow;
  }

  async validate(token: string): Promise<string> {
    const row = await this.findActiveRow(token);
    if (!row || row.revoked_at) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await this.revoke(token);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    await this.supabase.client
      .from('refresh_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', row.id);

    return row.user_id;
  }

  async rotate(token: string): Promise<{ userId: string; refresh: IssuedRefreshToken }> {
    const userId = await this.validate(token);
    await this.revoke(token);
    const refresh = await this.issue(userId);
    return { userId, refresh };
  }

  async revoke(token: string): Promise<void> {
    const row = await this.findActiveRow(token);
    if (!row) return;

    await this.supabase.client
      .from('refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', row.id);
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.supabase.client
      .from('refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('revoked_at', null);
  }
}
