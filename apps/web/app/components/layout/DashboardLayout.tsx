"use client";

import React, { createContext, useState, useContext, useEffect } from "react";
import Sidebar from "./Sidebar";
import TopHeader from "./TopHeader";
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

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <div className={styles.dashboardLayout}>
        <Sidebar />
        <TopHeader />
        <main className={styles.mainContent} id="main-content">
          {children}
        </main>
      </div>
    </ThemeContext.Provider>
  );
}
