import type { FeatureAccessMap, FeatureKey } from "./features";

const STORAGE_PREFIX = "vitas-custom-permissions";

export function loadCustomPermissions(userId: string): Partial<FeatureAccessMap> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}:${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<FeatureAccessMap>;
  } catch {
    return null;
  }
}

export function saveCustomPermissions(
  userId: string,
  permissions: Partial<FeatureAccessMap> | null,
): void {
  if (typeof window === "undefined") return;
  const key = `${STORAGE_PREFIX}:${userId}`;
  if (!permissions || Object.keys(permissions).length === 0) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(key, JSON.stringify(permissions));
}

export function mergeCustomPermission(
  userId: string,
  feature: FeatureKey,
  allowed: boolean,
): Partial<FeatureAccessMap> {
  const current = loadCustomPermissions(userId) ?? {};
  const next = { ...current, [feature]: allowed };
  saveCustomPermissions(userId, next);
  return next;
}

export function clearCustomPermissions(userId: string): void {
  saveCustomPermissions(userId, null);
}
