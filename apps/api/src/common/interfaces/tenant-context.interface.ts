import { Profile } from '../types/profile.types';

export interface TenantContext {
  companyId: string;
  profile: Profile;
}
