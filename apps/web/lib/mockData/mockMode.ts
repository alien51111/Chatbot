/**
 * Frontend demo (mock) data mode.
 *
 * - `NEXT_PUBLIC_USE_MOCK_DATA="true"`  → always serve the in-app mock dataset
 * - `NEXT_PUBLIC_USE_MOCK_DATA="false"` → live API reads only (DB may be empty in dev)
 * - unset → serve mock data only when no API base URL is configured
 *
 * When mock mode is on, read queries return the dataset in `lib/mockData/`
 * and write operations are disabled with a clear error message.
 */
export function isMockDataEnabled(): boolean {
  const flag = process.env.NEXT_PUBLIC_USE_MOCK_DATA;
  if (flag === "true") return true;
  if (flag === "false") return false;
  return !process.env.NEXT_PUBLIC_API_BASE_URL;
}

export const MOCK_DEMO_MODE_BLOCKED_MESSAGE =
  "Demo data mode is on - you can not edit or interact in the mode";

/** Throw a friendly error for write operations while demo data is active. */
export function assertMockWritesAllowed(): void {
  if (isMockDataEnabled()) {
    throw new Error(MOCK_DEMO_MODE_BLOCKED_MESSAGE);
  }
}
