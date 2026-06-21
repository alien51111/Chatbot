/** Read a positive integer worker concurrency from env (evaluated at module load for @Processor). */
export function workerConcurrency(envKey: string, defaultValue: number): number {
  const raw = Number(process.env[envKey]);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : defaultValue;
}

/** Per-conversation mutex TTL (seconds) for inbound/AI Redis locks. */
export function conversationLockTtlSeconds(): number {
  const raw = Number(process.env['LOCK_TTL_SECONDS']);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 60;
}

export const INBOUND_WORKER_CONCURRENCY = workerConcurrency('INBOUND_WORKER_CONCURRENCY', 5);
export const AI_WORKER_CONCURRENCY = workerConcurrency('AI_WORKER_CONCURRENCY', 3);
export const OUTBOUND_WORKER_CONCURRENCY = workerConcurrency('OUTBOUND_WORKER_CONCURRENCY', 5);

/** Seconds to long-poll when a worker's queue is empty (reduces idle Redis command volume). */
export const WORKER_DRAIN_DELAY = 30;

/** Milliseconds between stalled-job checks per worker. */
export const WORKER_STALLED_INTERVAL = 60000;
