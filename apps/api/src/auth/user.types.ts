import { UserRole } from '../common/constants/roles';

export type UserStatus = 'active' | 'inactive' | 'pending';

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
}
