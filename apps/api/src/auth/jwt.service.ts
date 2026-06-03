import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { UserRole } from '../common/constants/roles';

export interface AccessTokenPayload {
  userId: string;
  role: UserRole;
  name: string;
  email: string;
}

export interface SignedAccessToken {
  accessToken: string;
  expiresAt: number;
}

@Injectable()
export class JwtService {
  private readonly secret: string;
  private readonly accessExpiresIn: string;

  constructor(private readonly config: ConfigService) {
    this.secret =
      this.config.get<string>('JWT_SECRET') ??
      this.config.get<string>('AUTH_JWT_SECRET') ??
      '';

    if (!this.secret) {
      throw new Error('Missing JWT secret. Set JWT_SECRET or AUTH_JWT_SECRET.');
    }

    this.accessExpiresIn =
      this.config.get<string>('JWT_ACCESS_EXPIRES_IN') ??
      this.config.get<string>('JWT_EXPIRES_IN') ??
      '15m';
  }

  signAccess(payload: AccessTokenPayload): SignedAccessToken {
    const accessToken = jwt.sign(payload, this.secret, {
      expiresIn: this.accessExpiresIn as SignOptions['expiresIn'],
      subject: payload.userId,
    });

    const decoded = jwt.decode(accessToken);
    const expiresAt =
      typeof decoded === 'object' && decoded && 'exp' in decoded && decoded.exp
        ? Number(decoded.exp)
        : Math.floor(Date.now() / 1000) + 15 * 60;

    return { accessToken, expiresAt };
  }

  verifyAccess(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret);
      if (typeof decoded !== 'object' || decoded === null) {
        throw new UnauthorizedException('Invalid token');
      }

      const userId = decoded.userId ?? decoded.sub;
      const role = decoded.role;
      const name = decoded.name;
      const email = decoded.email;

      if (
        typeof userId !== 'string' ||
        typeof role !== 'string' ||
        typeof name !== 'string' ||
        typeof email !== 'string'
      ) {
        throw new UnauthorizedException('Invalid token payload');
      }

      return {
        userId,
        role: role as UserRole,
        name,
        email,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  /** @deprecated use signAccess */
  sign(payload: AccessTokenPayload): SignedAccessToken {
    return this.signAccess(payload);
  }

  /** @deprecated use verifyAccess */
  verify(token: string): AccessTokenPayload {
    return this.verifyAccess(token);
  }
}
