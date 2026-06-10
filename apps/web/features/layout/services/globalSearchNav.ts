import type { TranslationKey } from "@/lib/i18n/translations";
import {
  canAccessNav,
  firstAllowedSettingsPath,
  type FeatureAccessMap,
  type NavItemId,
} from "@/lib/permissions";

export type GlobalSearchNavItem = {
  id: NavItemId | "settings";
  labelKey: TranslationKey;
  href: string;
  keywords: string[];
};

export const GLOBAL_SEARCH_NAV_ITEMS: GlobalSearchNavItem[] = [
  {
    id: "dashboard",
    labelKey: "nav.dashboard",
    href: "/dashboard",
    keywords: ["dashboard", "home", "metrics", "overview"],
  },
  {
    id: "customer-support",
    labelKey: "nav.customerSupport",
    href: "/customer-support",
    keywords: ["support", "inbox", "customer", "chat", "messages", "whatsapp"],
  },
  {
    id: "ai-responses",
    labelKey: "nav.aiResponses",
    href: "/ai-responses",
    keywords: ["ai", "responses", "knowledge", "bot", "assistant"],
  },
  {
    id: "qualifications",
    labelKey: "nav.qualifications",
    href: "/qualifications",
    keywords: ["qualifications", "applicants", "leads", "loans", "officers"],
  },
  {
    id: "automated-flows",
    labelKey: "nav.automatedFlows",
    href: "/automated-flows",
    keywords: ["flows", "automation", "automated", "workflow"],
  },
  {
    id: "reports",
    labelKey: "nav.reports",
    href: "/reports",
    keywords: ["reports", "analytics", "export"],
  },
  {
    id: "settings",
    labelKey: "nav.settings",
    href: "/settings",
    keywords: ["settings", "profile", "team", "roles", "company", "preferences"],
  },
];

function navItemAllowed(access: FeatureAccessMap, item: GlobalSearchNavItem): boolean {
  if (item.id === "settings") {
    return canAccessNav(access, "settings");
  }
  return canAccessNav(access, item.id);
}

function resolveNavHref(item: GlobalSearchNavItem, access: FeatureAccessMap): string {
  if (item.id === "settings") {
    return firstAllowedSettingsPath(access);
  }
  return item.href;
}

export function matchNavItems(
  query: string,
  access: FeatureAccessMap,
  translate: (key: TranslationKey) => string,
): { id: string; title: string; href: string }[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  return GLOBAL_SEARCH_NAV_ITEMS.filter((item) => navItemAllowed(access, item)).flatMap((item) => {
    const label = translate(item.labelKey).toLowerCase();
    const matches =
      label.includes(normalized) ||
      item.keywords.some((keyword) => keyword.includes(normalized) || normalized.includes(keyword));

    if (!matches) return [];

    return [
      {
        id: `nav-${item.id}`,
        title: translate(item.labelKey),
        href: resolveNavHref(item, access),
      },
    ];
  });
}
