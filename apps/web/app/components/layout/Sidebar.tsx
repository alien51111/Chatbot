"use client";

import React, { useMemo } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import styles from "./Sidebar.module.css";
import { useSidebarLayout } from "./DashboardLayout";
import { firstGraphicLetter, useCompanySettings } from "../../context/CompanySettingsContext";
import {
  DashboardIcon,
  QualificationsIcon,
  AIResponsesIcon,
  CustomerSupportIcon,
  AutomatedFlowsIcon,
  ReportsIcon,
  SettingsIcon,
  LogoutIcon,
} from "../icons";

const menuItems = [
  { label: "Dashboard", href: "/dashboard", icon: DashboardIcon },
  { label: "Customer Support", href: "/customer-support", icon: CustomerSupportIcon },
  { label: "AI-Powered Responses", href: "/ai-responses", icon: AIResponsesIcon },
  { label: "Qualifications", href: "/qualifications", icon: QualificationsIcon },
  { label: "Automated Flows", href: "/automated-flows", icon: AutomatedFlowsIcon },
  { label: "Reports", href: "/reports", icon: ReportsIcon },
];

const settingsSubAppPaths = [
  "/settings/general",
  "/settings/notifications",
  "/settings/integrations",
  "/settings/ai-configuration",
  "/settings/roles",
];

const settingsItems = [
  { label: "General", href: "/settings/general", icon: SettingsIcon, match: "subapp" as const },
];

function CollapseChevron({ collapsed }: { collapsed: boolean }) {
  const size = 18;
  if (collapsed) {
    return (
      <svg
        className={styles.collapseChevronIcon}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    );
  }
  return (
    <svg
      className={styles.collapseChevronIcon}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useSidebarLayout();
  const { companyName, companyLogo } = useCompanySettings();

  const brandLetter = useMemo(() => firstGraphicLetter(companyName), [companyName]);
  const hasLogoGraphic = companyLogo.trim() !== "";

  return (
    <aside
      className={`${styles.sidebar} ${sidebarCollapsed ? styles.sidebarNarrow : ""}`}
      id="sidebar-nav"
    >
      <button
        type="button"
        className={styles.collapseRail}
        onClick={toggleSidebar}
        aria-expanded={!sidebarCollapsed}
        aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <span className={styles.collapseChevron}>
          <CollapseChevron collapsed={sidebarCollapsed} />
        </span>
      </button>

      {/* Logo */}
      <div className={styles.logo}>
        <div
          className={styles.logoBrand}
          title={sidebarCollapsed ? companyName : undefined}
        >
          {hasLogoGraphic ? (
            <Image
              src={companyLogo}
              alt={companyName}
              width={150}
              height={40}
              unoptimized
              className={`${styles.logoImage} ${styles.logoImageGraphic}`}
              priority={false}
            />
          ) : (
            <div className={styles.logoFallback} aria-hidden>
              {brandLetter}
            </div>
          )}

          {!sidebarCollapsed ? (
            <span className={styles.logoCompanyName}>{companyName}</span>
          ) : null}
        </div>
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
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    <item.icon size={17} />
                    <span className={styles.navLinkLabel}>{item.label}</span>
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
              const isActive =
                item.match === "subapp"
                  ? settingsSubAppPaths.some((p) => pathname === p)
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                    id={`nav-${item.href.replace(/\//g, "-").slice(1)}`}
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    <item.icon size={17} />
                    <span className={styles.navLinkLabel}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Logout at Bottom */}
      <div className={styles.userSection}>
        <button
          className={styles.logoutBtn}
          id="logout-button"
          title={sidebarCollapsed ? "Log Out" : undefined}
        >
          <LogoutIcon size={17} />
          <span className={styles.logoutLabel}>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
