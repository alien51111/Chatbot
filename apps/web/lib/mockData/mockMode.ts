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

/** Throw a friendly error for write operations while demo data is active. */
export function assertMockWritesAllowed(): void {
  if (isMockDataEnabled()) {
    throw new Error(
      "Demo data mode is on — changes are disabled. Set NEXT_PUBLIC_USE_MOCK_DATA=false in apps/web/.env.local to use live data.",
    );
  }
}
