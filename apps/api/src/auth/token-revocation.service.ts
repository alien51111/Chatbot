import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';

@Injectable()
export class TokenRevocationService {
  private readonly revoked = new Map<string, number>();

  private key(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private purgeExpired(now = Date.now()): void {
    for (const [hash, expiresAtMs] of this.revoked.entries()) {
      if (expiresAtMs <= now) {
        this.revoked.delete(hash);
      }
    }
  }

  revoke(token: string, expiresAtSeconds: number): void {
    this.purgeExpired();
    this.revoked.set(this.key(token), expiresAtSeconds * 1000);
  }

  isRevoked(token: string): boolean {
    this.purgeExpired();
    const expiresAtMs = this.revoked.get(this.key(token));
    if (!expiresAtMs) return false;
    if (expiresAtMs <= Date.now()) {
      this.revoked.delete(this.key(token));
      return false;
    }
    return true;
  }
}
