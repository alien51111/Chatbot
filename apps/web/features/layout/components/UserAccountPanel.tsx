"use client";

import { LogoutIcon } from "@/components/icons";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import styles from "./UserAccountPanel.module.css";

type UserAccountPanelProps = {
  onLogout: () => void;
};

export default function UserAccountPanel({ onLogout }: UserAccountPanelProps) {
  const { t } = useLanguage();

  return (
    <div className={styles.panel} id="user-account-panel" role="menu" aria-label={t("header.accountMenu")}>
      <button
        type="button"
        className={`${styles.menuItem} ${styles.menuItemDanger}`}
        id="user-account-logout"
        role="menuitem"
        onClick={onLogout}
      >
        <LogoutIcon size={17} />
        {t("nav.logout")}
      </button>
    </div>
  );
}
