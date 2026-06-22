import type Redis from 'ioredis';

export function createFakeRedisClient(): Redis {
  return {
    get: async () => null,
    set: async () => 'OK',
    incr: async () => 1,
    expire: async () => 1,
    pexpire: async () => 1,
    pttl: async () => -1,
    eval: async () => 1,
    quit: async () => undefined,
  } as unknown as Redis;
}
