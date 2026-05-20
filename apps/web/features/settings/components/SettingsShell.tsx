"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./SettingsShell.module.css";
import { SettingsIcon, BellIcon, IntegrationsIcon, RobotIcon, RolesIcon } from "@/components/icons";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";

const subNavItems: { labelKey: TranslationKey; href: string; icon: typeof SettingsIcon }[] = [
  { labelKey: "settings.general", href: "/settings/general", icon: SettingsIcon },
  { labelKey: "settings.notifications", href: "/settings/notifications", icon: BellIcon },
  { labelKey: "settings.integrations", href: "/settings/integrations", icon: IntegrationsIcon },
  { labelKey: "settings.aiConfiguration", href: "/settings/ai-configuration", icon: RobotIcon },
  { labelKey: "settings.roles", href: "/settings/roles", icon: RolesIcon },
];

export default function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <div className={styles.shell}>
      <aside className={styles.subNav} aria-label={t("settings.sections")}>
        <h2 className={styles.subNavTitle}>{t("settings.title")}</h2>
        <nav className={styles.subNavList}>
          {subNavItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.subNavLink} ${isActive ? styles.subNavLinkActive : ""}`}
              >
                <item.icon size={17} />
                <span>{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
