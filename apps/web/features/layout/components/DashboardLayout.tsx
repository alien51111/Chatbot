"use client";

import React, { createContext, useState, useContext, useEffect, useCallback } from "react";
import { CompanySettingsBootstrap } from "@/features/settings/components/CompanySettingsBootstrap";
import Sidebar from "./Sidebar";
import TopHeader from "./TopHeader";
import { NavAccessGuard } from "./NavAccessGuard";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import styles from "./DashboardLayout.module.css";

interface ThemeContextType {
  theme: "light" | "dark";
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  toggleTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

interface SidebarLayoutContextType {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  mobileNavOpen: boolean;
  openMobileNav: () => void;
  closeMobileNav: () => void;
  toggleMobileNav: () => void;
  isMobile: boolean;
  isTablet: boolean;
}

export const SidebarLayoutContext = createContext<SidebarLayoutContextType>({
  sidebarCollapsed: false,
  toggleSidebar: () => {},
  mobileNavOpen: false,
  openMobileNav: () => {},
  closeMobileNav: () => {},
  toggleMobileNav: () => {},
  isMobile: false,
  isTablet: false,
});

export function useSidebarLayout() {
  return useContext(SidebarLayoutContext);
}

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { isMobile, isTablet } = useBreakpoint();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!isMobile || !mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobile, mobileNavOpen]);

  useEffect(() => {
    if (!isMobile) setMobileNavOpen(false);
  }, [isMobile]);

  useEffect(() => {
    if (!mobileNavOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!isMobile || !mobileNavOpen) return;
    const firstFocusable = document
      .getElementById("sidebar-nav")
      ?.querySelector<HTMLElement>("button, a[href]");
    firstFocusable?.focus();
  }, [isMobile, mobileNavOpen]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const toggleSidebar = () => setSidebarCollapsed((c) => !c);
  const openMobileNav = useCallback(() => setMobileNavOpen(true), []);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const toggleMobileNav = useCallback(() => setMobileNavOpen((o) => !o), []);

  const layoutClassName = [
    styles.dashboardLayout,
    sidebarCollapsed && !isMobile && !isTablet ? styles.sidebarCollapsed : "",
    isMobile ? styles.isMobile : "",
    isTablet ? styles.isTablet : "",
    mobileNavOpen ? styles.mobileNavOpen : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <SidebarLayoutContext.Provider
        value={{
          sidebarCollapsed,
          toggleSidebar,
          mobileNavOpen,
          openMobileNav,
          closeMobileNav,
          toggleMobileNav,
          isMobile,
          isTablet,
        }}
      >
        <div className={layoutClassName}>
          <CompanySettingsBootstrap />
          {isMobile && mobileNavOpen ? (
            <button
              type="button"
              className={styles.mobileBackdrop}
              aria-label="Close menu"
              onClick={closeMobileNav}
            />
          ) : null}
          <Sidebar />
          <TopHeader />
          <main className={styles.mainContent} id="main-content">
            <NavAccessGuard>{children}</NavAccessGuard>
          </main>
        </div>
      </SidebarLayoutContext.Provider>
    </ThemeContext.Provider>
  );
}
