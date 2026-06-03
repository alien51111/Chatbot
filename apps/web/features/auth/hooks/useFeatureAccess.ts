"use client";

import { useMemo, useState, useEffect } from "react";
import { useAuthStore } from "../store/authStore";
import {
  type FeatureAccessMap,
  type FeatureKey,
  type NavItemId,
  type SettingsSubPageId,
  canAccessNav,
  canAccessSettingsPage,
  hasFeature,
  loadCustomPermissions,
  resolveFeatureAccess,
} from "@/lib/permissions";

export function useFeatureAccess(): FeatureAccessMap {
  const user = useAuthStore((state) => state.user);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener("vitas-permissions-changed", refresh);
    return () => window.removeEventListener("vitas-permissions-changed", refresh);
  }, []);

  return useMemo(() => {
    if (!user) return resolveFeatureAccess("support_agent");
    const custom = user.id ? loadCustomPermissions(user.id) : null;
    return resolveFeatureAccess(user.role, custom);
    // revision forces re-read of localStorage overrides
  }, [user, revision]);
}

export function useHasFeature(key: FeatureKey): boolean {
  const access = useFeatureAccess();
  return hasFeature(access, key);
}

export function useCanAccessNav(item: NavItemId): boolean {
  const access = useFeatureAccess();
  return canAccessNav(access, item);
}

export function useCanAccessSettingsPage(page: SettingsSubPageId): boolean {
  const access = useFeatureAccess();
  return canAccessSettingsPage(access, page);
}

export function useCanEditAutomatedFlows(): boolean {
  return useHasFeature("editAutomatedFlows");
}

export function useCanAssignConversations(): boolean {
  return useHasFeature("assignConversations");
}
