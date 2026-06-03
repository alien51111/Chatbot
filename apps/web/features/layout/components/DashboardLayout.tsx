"use client";

import React, { createContext, useState, useContext, useEffect } from "react";
import { CompanySettingsBootstrap } from "@/features/settings/components/CompanySettingsBootstrap";
import Sidebar from "./Sidebar";
import TopHeader from "./TopHeader";
import { NavAccessGuard } from "./NavAccessGuard";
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
}

export const SidebarLayoutContext = createContext<SidebarLayoutContextType>({
  sidebarCollapsed: false,
  toggleSidebar: () => {},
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

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const toggleSidebar = () => setSidebarCollapsed((c) => !c);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <SidebarLayoutContext.Provider value={{ sidebarCollapsed, toggleSidebar }}>
        <div
          className={`${styles.dashboardLayout} ${sidebarCollapsed ? styles.sidebarCollapsed : ""}`}
        >
          <CompanySettingsBootstrap />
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
