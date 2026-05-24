import { UserRole } from '../constants/roles';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  region: string | null;
  is_active: boolean;
  company_id?: string | null;
}

export interface AuthUser {
  id: string;
  email?: string;
}

export interface AuthenticatedRequest {
  user?: AuthUser;
  token?: string;
  profile?: Profile;
}
