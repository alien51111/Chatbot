import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../config/supabase.service';

export type InviteTokenPurpose = 'invite' | 'password_reset';

export type InviteTokenRow = {
  id: string;
  token: string;
  user_id: string;
  workspace_id: string | null;
  purpose: InviteTokenPurpose;
  expires_at: string;
  used_at: string | null;
  created_at: string;
};

@Injectable()
export class InviteTokensService {
  constructor(private readonly supabase: SupabaseService) {}

  async create(params: {
    userId: string;
    workspaceId?: string | null;
    purpose: InviteTokenPurpose;
    ttlHours?: number;
  }): Promise<InviteTokenRow> {
    const token = randomUUID();
    const ttlHours = params.ttlHours ?? 48;
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();

    const { data, error } = await this.supabase.client
      .from('invite_tokens')
      .insert({
        token,
        user_id: params.userId,
        workspace_id: params.workspaceId ?? null,
        purpose: params.purpose,
        expires_at: expiresAt,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new BadRequestException(error?.message ?? 'Failed to create invite token');
    }

    return data as InviteTokenRow;
  }

  async validate(token: string, purpose: InviteTokenPurpose): Promise<InviteTokenRow> {
    const { data, error } = await this.supabase.client
      .from('invite_tokens')
      .select('*')
      .eq('token', token)
      .eq('purpose', purpose)
      .maybeSingle();

    if (error || !data) {
      throw new BadRequestException('Invalid or expired token');
    }

    const row = data as InviteTokenRow;
    if (row.used_at) {
      throw new BadRequestException('This link has already been used');
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
      throw new BadRequestException('This link has expired');
    }

    return row;
  }

  async markUsed(token: string) {
    const { error } = await this.supabase.client
      .from('invite_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('token', token);

    if (error) throw new BadRequestException(error.message);
  }
}
