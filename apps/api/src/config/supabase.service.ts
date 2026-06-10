import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import ws from 'ws';

@Injectable()
export class SupabaseService {
  readonly client: SupabaseClient;

  constructor(private readonly config: ConfigService) {
    const url = this.config.getOrThrow<string>('SUPABASE_URL');
    const serviceRole =
      this.config.get<string>('SUPABASE_SERVICE_ROLE') ??
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');

    if (!serviceRole) {
      throw new Error(
        'Missing Supabase service role key. Set SUPABASE_SERVICE_ROLE or SUPABASE_SERVICE_ROLE_KEY.',
      );
    }

    this.client = createClient(url, serviceRole, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      realtime: {
        transport: ws as unknown as NonNullable<
          NonNullable<Parameters<typeof createClient>[2]>['realtime']
        >['transport'],
      },
    });
  }
}
