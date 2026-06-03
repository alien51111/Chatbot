"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./TopHeader.module.css";
import { SearchIcon, BellIcon, ChevronDownIcon } from "@/components/icons";
import { useTheme } from "./DashboardLayout";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { memberInitials } from "@/lib/roleLabels";
import { useNotificationsStore, type InAppNotification } from "@/stores/notificationsStore";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsPanelQuery,
  useNotificationsQuery,
} from "@/features/settings/services/notificationsApi";
import NotificationsPanel from "./NotificationsPanel";

function TranslateGlobeIcon({ size = 20, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z" />
    </svg>
  );
}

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
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale, t } = useLanguage();
  const user = useAuthStore((state) => state.user);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const items = useNotificationsStore((state) => state.items);
  const hydrated = useNotificationsStore((state) => state.hydrated);
  const hydrateNotifications = useNotificationsStore((state) => state.hydrate);
  const markAllRead = useNotificationsStore((state) => state.markAllRead);
  const markRead = useNotificationsStore((state) => state.markRead);
  const removeExpired = useNotificationsStore((state) => state.removeExpired);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const notificationsQuery = useNotificationsQuery(50, notificationsEnabled);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelQuery = useNotificationsPanelQuery(panelOpen);
  const markAllReadMutation = useMarkAllNotificationsReadMutation();
  const markReadMutation = useMarkNotificationReadMutation();
  const notificationsRef = useRef<HTMLDivElement>(null);
  const languageBadge = locale === "ar" ? "EN" : "AR";

  useEffect(() => {
    const enable = () => setNotificationsEnabled(true);

    if (typeof requestIdleCallback !== "undefined") {
      const id = requestIdleCallback(enable, { timeout: 2000 });
      return () => cancelIdleCallback(id);
    }

    const timer = window.setTimeout(enable, 100);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (hydrated || !notificationsQuery.data?.notifications) return;
    hydrateNotifications(notificationsQuery.data.notifications);
  }, [hydrateNotifications, hydrated, notificationsQuery.data?.notifications]);

  useEffect(() => {
    if (!panelOpen || !panelQuery.data?.notifications) return;
    hydrateNotifications(panelQuery.data.notifications);
    removeExpired();
  }, [hydrateNotifications, panelOpen, panelQuery.data?.notifications, removeExpired]);

  useEffect(() => {
    if (!panelOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!notificationsRef.current?.contains(event.target as Node)) {
        setPanelOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanelOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [panelOpen]);

  const displayName = user?.fullName?.trim() || t("header.defaultUserName");
  const displayEmail = user?.email?.trim() || "";
  const initials = useMemo(() => memberInitials(user?.fullName), [user?.fullName]);
  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    const query = event.currentTarget.value.trim();
    if (!query) return;
    router.push(`/customer-support?search=${encodeURIComponent(query)}`);
  };

  const handleNotificationsClick = () => {
    const nextOpen = !panelOpen;
    setPanelOpen(nextOpen);
    if (!nextOpen) return;

    removeExpired();
    markAllRead();
    markAllReadMutation.mutate();
  };

  const handleNotificationSelect = (notification: InAppNotification) => {
    if (!notification.read) {
      markRead(notification.id);
      markReadMutation.mutate(notification.id);
    }
    setPanelOpen(false);
  };

  return (
    <header className={styles.header} id="top-header">
      <div className={styles.searchArea}>
        <div className={styles.searchBox} id="global-search">
          <SearchIcon size={15} color="#6b6b6d" />
          <input
            type="text"
            placeholder={t("header.search")}
            className={styles.searchInput}
            id="global-search-input"
            onKeyDown={handleSearchKeyDown}
          />
        </div>
      </div>

      <div className={styles.actions}>
        <button
          className={styles.iconBtn}
          id="language-toggle"
          type="button"
          title={t("header.toggleLanguage")}
          aria-label={t("header.toggleLanguage")}
          onClick={toggleLocale}
        >
          <TranslateGlobeIcon size={19} />
          <span className={styles.langBadge} aria-hidden>
            {languageBadge}
          </span>
        </button>

        <button
          className={styles.iconBtn}
          id="dark-mode-toggle"
          type="button"
          title={t("header.toggleTheme")}
          aria-label={t("header.toggleTheme")}
          onClick={toggleTheme}
        >
          <SunMoonIcon isDark={theme === "dark"} size={19} />
        </button>

        <div className={styles.notificationsWrapper} ref={notificationsRef}>
          <button
            className={styles.iconBtn}
            id="notifications-bell"
            type="button"
            title={t("header.notifications")}
            aria-label={t("header.notifications")}
            aria-expanded={panelOpen}
            aria-haspopup="dialog"
            onClick={handleNotificationsClick}
          >
            <BellIcon size={19} />
            {unreadCount > 0 ? <span className={styles.notifBadge}>{badgeLabel}</span> : null}
          </button>

          {panelOpen ? (
            <NotificationsPanel
              items={items}
              showEmpty={panelQuery.isSuccess && items.length === 0}
              onSelect={handleNotificationSelect}
            />
          ) : null}
        </div>

        <div className={styles.userProfile} id="user-profile-dropdown">
          <div className={styles.avatar}>
            <div className={styles.avatarPlaceholder}>{initials}</div>
          </div>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{displayName}</span>
            {displayEmail ? <span className={styles.userHandle}>{displayEmail}</span> : null}
          </div>
          <ChevronDownIcon size={14} color="#6b6b6d" />
        </div>
      </div>
    </header>
  );
}
