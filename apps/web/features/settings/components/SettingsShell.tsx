"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./SettingsShell.module.css";
import {
  SettingsIcon,
  BellIcon,
  IntegrationsIcon,
  RobotIcon,
  RolesIcon,
  UsersIcon,
} from "@/components/icons";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useFeatureAccess } from "@/features/auth/hooks/useFeatureAccess";
import { SETTINGS_SUB_PAGES, canAccessSettingsPage } from "@/lib/permissions";

const ICONS = {
  personal: UsersIcon,
  general: SettingsIcon,
  notifications: BellIcon,
  integrations: IntegrationsIcon,
  "ai-configuration": RobotIcon,
  roles: RolesIcon,
} as const;

export default function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const access = useFeatureAccess();

  const visibleItems = useMemo(
    () => SETTINGS_SUB_PAGES.filter((page) => canAccessSettingsPage(access, page.id)),
    [access],
  );

  return (
    <div className={styles.shell}>
      <aside className={styles.subNav} aria-label={t("settings.sections")}>
        <h2 className={styles.subNavTitle}>{t("settings.title")}</h2>
        <nav className={styles.subNavList}>
          {visibleItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = ICONS[item.id];
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.subNavLink} ${isActive ? styles.subNavLinkActive : ""}`}
              >
                <Icon size={17} />
                <span>{t(item.labelKey as TranslationKey)}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
