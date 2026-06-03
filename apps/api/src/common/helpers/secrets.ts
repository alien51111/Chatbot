/** True when a value looks like a masked secret shown in the UI (not a real key). */
export function isMaskedSecret(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  return value.includes('•') || value.includes('●') || /^\*+$/.test(value.trim());
}

export function normalizeSecretInput(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed || isMaskedSecret(trimmed)) return undefined;
  return trimmed;
}
