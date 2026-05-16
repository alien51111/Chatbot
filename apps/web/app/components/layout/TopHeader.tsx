"use client";

import React from "react";
import styles from "./TopHeader.module.css";
import { SearchIcon, BellIcon, ChevronDownIcon } from "../icons";
import { useTheme } from "./DashboardLayout";

/* Professional Globe-Translation icon */
function TranslateGlobeIcon({ size = 20, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z" />
    </svg>
  );
}

/* Sun/Moon toggle icon */
function SunMoonIcon({ isDark, size = 20 }: { isDark: boolean; size?: number }) {
  if (isDark) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export default function TopHeader() {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className={styles.header} id="top-header">
      {/* Search Bar */}
      <div className={styles.searchArea}>
        <div className={styles.searchBox} id="global-search">
          <SearchIcon size={15} color="#6b6b6d" />
          <input
            type="text"
            placeholder="Search..."
            className={styles.searchInput}
            id="global-search-input"
          />
        </div>
      </div>

      {/* Right Actions */}
      <div className={styles.actions}>
        {/* Language Toggle */}
        <button className={styles.iconBtn} id="language-toggle" title="Toggle Language (AR/EN)">
          <TranslateGlobeIcon size={19} />
        </button>

        {/* Dark/light Mode Toggle */}
        <button className={styles.iconBtn} id="dark-mode-toggle" title="Toggle Theme" onClick={toggleTheme}>
          <SunMoonIcon isDark={theme === "dark"} size={19} />
        </button>

        {/* Notifications */}
        <button className={styles.iconBtn} id="notifications-bell" title="Notifications">
          <BellIcon size={19} />
          <span className={styles.notifBadge}>3</span>
        </button>

        {/* User Profile */}
        <div className={styles.userProfile} id="user-profile-dropdown">
          <div className={styles.avatar}>
            <div className={styles.avatarPlaceholder}>NS</div>
          </div>
          <div className={styles.userInfo}>
            <span className={styles.userName}>Noor Saadi</span>
            <span className={styles.userHandle}>@reallygreatsite</span>
          </div>
          <ChevronDownIcon size={14} color="#6b6b6d" />
        </div>
      </div>
    </header>
  );
}
