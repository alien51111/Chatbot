"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import styles from "./Sidebar.module.css";
import {
  DashboardIcon,
  QualificationsIcon,
  AIResponsesIcon,
  CustomerSupportIcon,
  AutomatedFlowsIcon,
  SettingsIcon,
  RolesIcon,
  LogoutIcon,
} from "../icons";

const menuItems = [
  { label: "Dashboard", href: "/dashboard", icon: DashboardIcon },
  { label: "Customer Support", href: "/customer-support", icon: CustomerSupportIcon },
  { label: "AI-Powered Responses", href: "/ai-responses", icon: AIResponsesIcon },
  { label: "Qualifications", href: "/qualifications", icon: QualificationsIcon },
  { label: "Automated Flows", href: "/automated-flows", icon: AutomatedFlowsIcon },
];

const settingsItems = [
  { label: "General", href: "/settings/general", icon: SettingsIcon },
  { label: "Role & Permissions", href: "/settings/roles", icon: RolesIcon },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className={styles.sidebar} id="sidebar-nav">
      {/* Logo */}
      <div className={styles.logo}>
        <Image
          src="/Vitas.png"
          alt="Vitas - Financing A Better World"
          width={150}
          height={40}
          className={styles.logoImage}
          priority
        />
      </div>

      {/* Navigation */}
      <nav className={styles.nav}>
        {/* Menu Section */}
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Menu</span>
          <ul className={styles.navList}>
            {menuItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                    id={`nav-${item.href.replace(/\//g, "-").slice(1)}`}
                  >
                    <item.icon size={17} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Settings Section */}
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Settings</span>
          <ul className={styles.navList}>
            {settingsItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                    id={`nav-${item.href.replace(/\//g, "-").slice(1)}`}
                  >
                    <item.icon size={17} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Logout at Bottom */}
      <div className={styles.userSection}>
        <button className={styles.logoutBtn} id="logout-button">
          <LogoutIcon size={17} />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
