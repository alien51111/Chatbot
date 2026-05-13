"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./SettingsShell.module.css";
import { SettingsIcon, BellIcon, IntegrationsIcon, RobotIcon, RolesIcon } from "../icons";

const subNavItems = [
  { label: "General", href: "/settings/general", icon: SettingsIcon },
  { label: "Notifications", href: "/settings/notifications", icon: BellIcon },
  { label: "Integrations", href: "/settings/integrations", icon: IntegrationsIcon },
  { label: "AI Configuration", href: "/settings/ai-configuration", icon: RobotIcon },
  { label: "Role & Permissions", href: "/settings/roles", icon: RolesIcon },
];

export default function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className={styles.shell}>
      <aside className={styles.subNav} aria-label="Settings sections">
        <h2 className={styles.subNavTitle}>Settings</h2>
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
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
