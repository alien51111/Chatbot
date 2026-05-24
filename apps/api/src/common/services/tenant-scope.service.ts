import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../config/supabase.service';
import { Profile } from '../types/profile.types';
import { TenantContext } from '../interfaces/tenant-context.interface';

@Injectable()
export class TenantScopeService {
  constructor(private readonly supabase: SupabaseService) {}

  resolveCompanyId(profile: Profile, headerCompanyId?: string): string {
    const companyId = headerCompanyId ?? profile.company_id;
    if (!companyId) {
      throw new BadRequestException(
        'Company context required. Set X-Company-Id header or assign a default company to the user.',
      );
    }
    return companyId;
  }

  async assertMembership(profileId: string, companyId: string): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('company_members')
      .select('id')
      .eq('company_id', companyId)
      .eq('profile_id', profileId)
      .eq('is_active', true)
      .maybeSingle();

    if (error?.code === 'PGRST205' || error?.code === '42P01') {
      return;
    }
    if (error) throw error;
    if (data) return;

    const { data: profile } = await this.supabase.client
      .from('profiles')
      .select('company_id')
      .eq('id', profileId)
      .maybeSingle();

    if (profile?.company_id === companyId) return;

    throw new NotFoundException('Company membership not found');
  }

  async buildContext(
    profile: Profile,
    headerCompanyId?: string,
  ): Promise<TenantContext> {
    const companyId = this.resolveCompanyId(profile, headerCompanyId);
    await this.assertMembership(profile.id, companyId);
    return { companyId, profile };
  }
}
