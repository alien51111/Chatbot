export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role?: string;
  region?: string | null;
  companyId?: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  refreshExpiresAt: number;
  user: AuthUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupCredentials {
  fullName: string;
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface TokenPasswordPayload {
  token: string;
  password: string;
}

export interface AuthMessageResponse {
  message: string;
}
