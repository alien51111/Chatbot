"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatRelativeTime } from "@/features/chat/services/knowledgeBase";
import type { InAppNotification } from "@/stores/notificationsStore";
import styles from "./NotificationsPanel.module.css";

type NotificationsPanelProps = {
  items: InAppNotification[];
  showEmpty?: boolean;
  onSelect: (notification: InAppNotification) => void;
};

function resolveNotificationHref(notification: InAppNotification): string | null {
  const conversationId = notification.metadata?.conversationId;
  if (typeof conversationId === "string" && conversationId.trim()) {
    return `/customer-support?conversation=${encodeURIComponent(conversationId)}`;
  }

  const leadId = notification.metadata?.leadId;
  if (typeof leadId === "string" && leadId.trim()) {
    return `/qualifications?lead=${encodeURIComponent(leadId)}`;
  }

  const type = notification.type?.toLowerCase() ?? "";
  if (type.includes("lead") || type.includes("qualification")) {
    return "/qualifications";
  }
  if (type.includes("conversation") || type.includes("message") || type.includes("escalation")) {
    return "/customer-support";
  }

  return null;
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
          ? sortedItems.map((notification) => (
              <button
                key={notification.id}
                type="button"
                className={`${styles.item} ${notification.read ? "" : styles.itemUnread}`}
                onClick={() => handleSelect(notification)}
              >
                <div className={styles.itemRow}>
                  {!notification.read ? <span className={styles.unreadDot} aria-hidden /> : null}
                  <div className={styles.itemContent}>
                    <span className={styles.itemTitle}>{notification.title}</span>
                    {notification.body ? <span className={styles.itemBody}>{notification.body}</span> : null}
                    <span className={styles.itemMeta}>{formatRelativeTime(notification.createdAt)}</span>
                  </div>
                </div>
              </button>
            ))
          : null}
      </div>
    </div>
  );
}
