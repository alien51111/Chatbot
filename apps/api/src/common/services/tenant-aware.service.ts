import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../config/supabase.service';
import { TenantScopeService } from '../services/tenant-scope.service';
import { Profile } from '../types/profile.types';
import { TenantContext } from '../interfaces/tenant-context.interface';

@Injectable()
export abstract class TenantAwareService {
  constructor(
    protected readonly supabase: SupabaseService,
    protected readonly tenantScope: TenantScopeService,
  ) {}

  protected async tenant(
    profile: Profile,
    companyId?: string,
  ): Promise<TenantContext> {
    return this.tenantScope.buildContext(profile, companyId);
  }

  protected get db() {
    return this.supabase.client;
  }
}
