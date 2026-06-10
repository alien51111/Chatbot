"use client";

import React, { useMemo, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import styles from "./Sidebar.module.css";
import { useSidebarLayout } from "./DashboardLayout";
import { firstGraphicLetter, useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useLogout } from "@/features/auth";
import { useFeatureAccess } from "@/features/auth/hooks/useFeatureAccess";
import { canAccessNav, firstAllowedSettingsPath, type NavItemId } from "@/lib/permissions";
import {
  DashboardIcon,
  QualificationsIcon,
  AIResponsesIcon,
  CustomerSupportIcon,
  AutomatedFlowsIcon,
  ReportsIcon,
  SettingsIcon,
  LogoutIcon,
  CloseIcon,
} from "@/components/icons";

const menuItems: { id: NavItemId; labelKey: TranslationKey; href: string; icon: typeof DashboardIcon }[] = [
  { id: "dashboard", labelKey: "nav.dashboard", href: "/dashboard", icon: DashboardIcon },
  { id: "customer-support", labelKey: "nav.customerSupport", href: "/customer-support", icon: CustomerSupportIcon },
  { id: "ai-responses", labelKey: "nav.aiResponses", href: "/ai-responses", icon: AIResponsesIcon },
  { id: "qualifications", labelKey: "nav.qualifications", href: "/qualifications", icon: QualificationsIcon },
  { id: "automated-flows", labelKey: "nav.automatedFlows", href: "/automated-flows", icon: AutomatedFlowsIcon },
  { id: "reports", labelKey: "nav.reports", href: "/reports", icon: ReportsIcon },
];

function CollapseChevron({ collapsed, isRtl }: { collapsed: boolean; isRtl: boolean }) {
  const size = 18;
  const points = collapsed
    ? isRtl
      ? "m15 18-6-6 6-6"
      : "m9 18 6-6-6-6"
    : isRtl
      ? "m9 18 6-6-6-6"
      : "m15 18-6-6 6-6";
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
      <path d={points} />
    </svg>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar, mobileNavOpen, closeMobileNav, isMobile, isTablet } =
    useSidebarLayout();
  const { companyName, companyLogo } = useCompanySettings();
  const { t, isRtl } = useLanguage();
  const logout = useLogout();
  const access = useFeatureAccess();

  const visibleMenuItems = useMemo(
    () => menuItems.filter((item) => canAccessNav(access, item.id)),
    [access],
  );

  const settingsHref = useMemo(() => firstAllowedSettingsPath(access), [access]);
  const showSettings = canAccessNav(access, "settings");

  const brandLetter = useMemo(() => firstGraphicLetter(companyName), [companyName]);
  const hasLogoGraphic = companyLogo.trim() !== "";

  const settingsActive = pathname.startsWith("/settings");

  const showNarrow = isTablet || (sidebarCollapsed && !isMobile);
  const showCollapseRail = !isMobile && !isTablet;

  useEffect(() => {
    if (isMobile) closeMobileNav();
  }, [pathname, isMobile, closeMobileNav]);

  const sidebarClassName = [
    styles.sidebar,
    showNarrow ? styles.sidebarNarrow : "",
    isMobile ? styles.sidebarMobile : "",
    isMobile && mobileNavOpen ? styles.sidebarMobileOpen : "",
    isMobile && !mobileNavOpen ? styles.sidebarMobileClosed : "",
    isRtl ? styles.sidebarRtl : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <aside
      className={sidebarClassName}
      id="sidebar-nav"
      aria-hidden={isMobile && !mobileNavOpen}
      aria-modal={isMobile && mobileNavOpen ? true : undefined}
      role={isMobile ? "dialog" : undefined}
      aria-label={isMobile ? t("nav.menu") : undefined}
    >
      {showCollapseRail ? (
        <button
          type="button"
          className={styles.collapseRail}
          onClick={toggleSidebar}
          aria-expanded={!sidebarCollapsed}
          aria-label={sidebarCollapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
        >
          <span className={styles.collapseChevron}>
            <CollapseChevron collapsed={sidebarCollapsed} isRtl={isRtl} />
          </span>
        </button>
      ) : null}

      <div className={styles.logo}>
        {isMobile ? (
          <button
            type="button"
            className={styles.mobileCloseBtn}
            onClick={closeMobileNav}
            aria-label={t("nav.closeMenu")}
          >
            <CloseIcon size={20} />
          </button>
        ) : null}
        <div className={styles.logoBrand} title={showNarrow ? companyName : undefined}>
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

          {!showNarrow ? <span className={styles.logoCompanyName}>{companyName}</span> : null}
        </div>
      </div>

      <nav className={styles.nav}>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t("nav.menu")}</span>
          <ul className={styles.navList}>
            {visibleMenuItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              const label = t(item.labelKey);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                    id={`nav-${item.href.replace(/\//g, "-").slice(1)}`}
                    title={showNarrow ? label : undefined}
                  >
                    <item.icon size={17} />
                    <span className={styles.navLinkLabel}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {showSettings ? (
          <div className={styles.section}>
            <span className={styles.sectionLabel}>{t("nav.settings")}</span>
            <ul className={styles.navList}>
              <li>
                <Link
                  href={settingsHref}
                  className={`${styles.navLink} ${settingsActive ? styles.navLinkActive : ""}`}
                  id="nav-settings-general"
                  title={showNarrow ? t("nav.general") : undefined}
                >
                  <SettingsIcon size={17} />
                  <span className={styles.navLinkLabel}>{t("nav.general")}</span>
                </Link>
              </li>
            </ul>
          </div>
        ) : null}
      </nav>

      <div className={styles.userSection}>
        <button
          className={styles.logoutBtn}
          id="logout-button"
          type="button"
          title={showNarrow ? t("nav.logout") : undefined}
          onClick={logout}
        >
          <LogoutIcon size={17} />
          <span className={styles.logoutLabel}>{t("nav.logout")}</span>
        </button>
      </div>
    </aside>
  );
}
