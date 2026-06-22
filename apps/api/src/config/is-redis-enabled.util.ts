import type { ConfigService } from '@nestjs/config';

export function isRedisEnabled(config?: ConfigService): boolean {
  const raw = config?.get<string>('REDIS_ENABLED') ?? process.env['REDIS_ENABLED'];
  if (raw === undefined || raw === '') return true;
  return String(raw).trim().toLowerCase() !== 'false';
}
