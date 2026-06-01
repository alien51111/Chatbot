"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatRelativeTime } from "@/features/chat/services/knowledgeBase";
import {
  getNotificationPresentation,
  resolveNotificationHref,
  type NotificationPresentation,
} from "@/lib/notifications/types";
import type { InAppNotification } from "@/stores/notificationsStore";
import styles from "./NotificationsPanel.module.css";

type NotificationsPanelProps = {
  items: InAppNotification[];
  showEmpty?: boolean;
  onSelect: (notification: InAppNotification) => void;
};

function typeClassFor(cssClass: NotificationPresentation["cssClass"]): string {
  const fallback = styles.notifOther ?? "";
  switch (cssClass) {
    case "notifAdmin":
      return styles.notifAdmin ?? fallback;
    case "notifAssignment":
      return styles.notifAssignment ?? fallback;
    case "notifMessage":
      return styles.notifMessage ?? fallback;
    case "notifEscalation":
      return styles.notifEscalation ?? fallback;
    case "notifAiReview":
      return styles.notifAiReview ?? fallback;
    case "notifLead":
      return styles.notifLead ?? fallback;
    default:
      return fallback;
  }
}

export default function NotificationsPanel({ items, showEmpty = false, onSelect }: NotificationsPanelProps) {
  const router = useRouter();
  const { t } = useLanguage();

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [items],
  );

  const handleSelect = (notification: InAppNotification) => {
    onSelect(notification);
    const href = resolveNotificationHref(notification);
    if (href) router.push(href);
  };

  return (
    <div className={styles.panel} id="notifications-panel" role="dialog" aria-label={t("header.notificationsPanelTitle")}>
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <span className={styles.title}>{t("header.notificationsPanelTitle")}</span>
          <span className={styles.subtitle}>{t("header.notificationsLastMonth")}</span>
        </div>
      </div>

      <div className={styles.list}>
        {showEmpty && sortedItems.length === 0 ? (
          <p className={styles.empty}>{t("header.notificationsEmpty")}</p>
        ) : null}
        {sortedItems.length > 0
          ? sortedItems.map((notification) => {
              const presentation = getNotificationPresentation(notification.type);
              return (
              <button
                key={notification.id}
                type="button"
                className={`${styles.item} ${notification.read ? "" : styles.itemUnread}`}
                onClick={() => handleSelect(notification)}
              >
                <div className={styles.itemRow}>
                  {!notification.read ? <span className={styles.unreadDot} aria-hidden /> : null}
                  <div className={styles.itemContent}>
                    <span className={`${styles.typeBadge} ${typeClassFor(presentation.cssClass)}`}>
                      {t(presentation.labelKey)}
                    </span>
                    <span className={styles.itemTitle}>{notification.title}</span>
                    {notification.body ? <span className={styles.itemBody}>{notification.body}</span> : null}
                    <span className={styles.itemMeta}>{formatRelativeTime(notification.createdAt)}</span>
                  </div>
                </div>
              </button>
            );
            })
          : null}
      </div>
    </div>
  );
}
