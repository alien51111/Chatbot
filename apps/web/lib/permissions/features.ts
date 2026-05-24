export const ROLES = {
  ADMIN: "admin",
  LOAN_OFFICER: "loan_officer",
  SUPPORT: "support",
  CUSTOM: "custom",
} as const;

export type AppRole = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSION_FEATURES = [
  { key: "viewDashboard", label: "View Dashboard" },
  { key: "viewQualifications", label: "View Qualifications" },
  { key: "viewAutomatedFlows", label: "View Automated Flows" },
  { key: "editAutomatedFlows", label: "Edit Automated Flows" },
  { key: "viewReports", label: "View Reports" },
  { key: "handleConversations", label: "Handle Conversations" },
  { key: "assignConversations", label: "Assign Conversations to Agents" },
  { key: "exportReports", label: "Export Reports" },
  { key: "viewAiResponses", label: "View AI-Powered Responses" },
  { key: "settingsPersonal", label: "Personal Information (Settings)" },
  { key: "settingsNotifications", label: "Notifications (Settings)" },
  { key: "settingsCompanyGeneral", label: "Company General (Settings)" },
  { key: "settingsIntegrations", label: "Integrations (Settings)" },
  { key: "settingsAiConfiguration", label: "AI Configuration (Settings)" },
  { key: "settingsRolesPermissions", label: "Role & Permissions (Settings)" },
] as const;

export type FeatureKey = (typeof PERMISSION_FEATURES)[number]["key"];

export type FeatureAccessMap = Record<FeatureKey, boolean>;

function allFeatures(value: boolean): FeatureAccessMap {
  return Object.fromEntries(PERMISSION_FEATURES.map((f) => [f.key, value])) as FeatureAccessMap;
}

function roleAccess(overrides: Partial<FeatureAccessMap>): FeatureAccessMap {
  return { ...allFeatures(false), ...overrides };
}

export function getDefaultRoleAccess(role: string): FeatureAccessMap {
  switch (role) {
    case ROLES.ADMIN:
      return allFeatures(true);
    case ROLES.LOAN_OFFICER:
      return roleAccess({
        viewDashboard: true,
        viewQualifications: true,
        viewAutomatedFlows: true,
        viewReports: true,
        exportReports: true,
        settingsPersonal: true,
        settingsNotifications: true,
      });
    case ROLES.CUSTOM:
      return roleAccess({
        viewDashboard: true,
        settingsPersonal: true,
        settingsNotifications: true,
      });
    case ROLES.SUPPORT:
    default:
      return roleAccess({
        viewDashboard: true,
        handleConversations: true,
        settingsPersonal: true,
        settingsNotifications: true,
      });
  }
}

export const DEFAULT_ROLE_ACCESS: Record<string, FeatureAccessMap> = {
  admin: getDefaultRoleAccess(ROLES.ADMIN),
  loan_officer: getDefaultRoleAccess(ROLES.LOAN_OFFICER),
  support: getDefaultRoleAccess(ROLES.SUPPORT),
  custom: getDefaultRoleAccess(ROLES.CUSTOM),
};

export function normalizeRole(role: string | undefined | null): string {
  if (!role) return ROLES.SUPPORT;
  if (role === "customer_support") return ROLES.SUPPORT;
  if (role === "agent") return ROLES.SUPPORT;
  return role;
}

export function resolveFeatureAccess(
  role: string | undefined | null,
  customOverrides?: Partial<FeatureAccessMap> | null,
): FeatureAccessMap {
  const normalized = normalizeRole(role);
  const base = getDefaultRoleAccess(normalized === ROLES.ADMIN ? ROLES.ADMIN : normalized);

  if (!customOverrides) return base;

  const merged: FeatureAccessMap = { ...base };
  for (const [key, value] of Object.entries(customOverrides)) {
    if (typeof value === "boolean" && key in merged) {
      merged[key as FeatureKey] = value;
    }
  }
  return merged;
}

export function hasFeature(access: FeatureAccessMap, key: FeatureKey): boolean {
  return Boolean(access[key]);
}

export type NavItemId =
  | "dashboard"
  | "customer-support"
  | "ai-responses"
  | "qualifications"
  | "automated-flows"
  | "reports"
  | "settings";

const NAV_FEATURE_MAP: Record<NavItemId, FeatureKey[]> = {
  dashboard: ["viewDashboard"],
  "customer-support": ["handleConversations", "assignConversations"],
  "ai-responses": ["viewAiResponses"],
  qualifications: ["viewQualifications"],
  "automated-flows": ["viewAutomatedFlows"],
  reports: ["viewReports"],
  settings: [
    "settingsPersonal",
    "settingsNotifications",
    "settingsCompanyGeneral",
    "settingsIntegrations",
    "settingsAiConfiguration",
    "settingsRolesPermissions",
  ],
};

export function canAccessNav(access: FeatureAccessMap, item: NavItemId): boolean {
  const keys = NAV_FEATURE_MAP[item];
  return keys.some((key) => hasFeature(access, key));
}

export type SettingsSubPageId =
  | "personal"
  | "general"
  | "notifications"
  | "integrations"
  | "ai-configuration"
  | "roles";

const SETTINGS_FEATURE_MAP: Record<SettingsSubPageId, FeatureKey> = {
  personal: "settingsPersonal",
  general: "settingsCompanyGeneral",
  notifications: "settingsNotifications",
  integrations: "settingsIntegrations",
  "ai-configuration": "settingsAiConfiguration",
  roles: "settingsRolesPermissions",
};

export const SETTINGS_SUB_PAGES: {
  id: SettingsSubPageId;
  href: string;
  labelKey: string;
}[] = [
  { id: "personal", href: "/settings/personal", labelKey: "settings.personal" },
  { id: "general", href: "/settings/general", labelKey: "settings.general" },
  { id: "notifications", href: "/settings/notifications", labelKey: "settings.notifications" },
  { id: "integrations", href: "/settings/integrations", labelKey: "settings.integrations" },
  { id: "ai-configuration", href: "/settings/ai-configuration", labelKey: "settings.aiConfiguration" },
  { id: "roles", href: "/settings/roles", labelKey: "settings.roles" },
];

export function canAccessSettingsPage(access: FeatureAccessMap, page: SettingsSubPageId): boolean {
  return hasFeature(access, SETTINGS_FEATURE_MAP[page]);
}

export function firstAllowedSettingsPath(access: FeatureAccessMap): string {
  for (const page of SETTINGS_SUB_PAGES) {
    if (canAccessSettingsPage(access, page.id)) return page.href;
  }
  return "/dashboard";
}

const NAV_PATHS: { id: NavItemId; prefix: string }[] = [
  { id: "dashboard", prefix: "/dashboard" },
  { id: "customer-support", prefix: "/customer-support" },
  { id: "ai-responses", prefix: "/ai-responses" },
  { id: "qualifications", prefix: "/qualifications" },
  { id: "automated-flows", prefix: "/automated-flows" },
  { id: "reports", prefix: "/reports" },
  { id: "settings", prefix: "/settings" },
];

export function navItemForPath(pathname: string): NavItemId | null {
  if (pathname === "/") return "dashboard";
  for (const item of NAV_PATHS) {
    if (pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)) {
      return item.id;
    }
  }
  return null;
}

export function firstAllowedNavPath(access: FeatureAccessMap): string {
  for (const item of NAV_PATHS) {
    if (canAccessNav(access, item.id)) {
      return item.id === "settings" ? firstAllowedSettingsPath(access) : item.prefix;
    }
  }
  return "/dashboard";
}

export const ROLE_CARD_DEFINITIONS = [
  {
    id: "admin",
    name: "Admin",
    description: "Full system access including manual conversation assignment.",
    icon: "admin" as const,
    locked: true,
  },
  {
    id: "loan_officer",
    name: "Loan Officer",
    description: "Qualifications, read-only flows, reports, and personal settings.",
    icon: "officer" as const,
    locked: true,
  },
  {
    id: "support",
    name: "Customer Support",
    description: "Handle customer conversations and manage personal settings.",
    icon: "support" as const,
    locked: true,
  },
  {
    id: "custom",
    name: "Custom",
    description: "Per-user overrides applied via the team member kebab menu.",
    icon: "custom" as const,
    locked: true,
  },
];
