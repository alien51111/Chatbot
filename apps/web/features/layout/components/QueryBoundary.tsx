"use client";

import React from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import styles from "./QueryBoundary.module.css";

export type QueryBoundaryProps = {
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string | null;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: React.ReactNode;
  /** @deprecated Loading always uses the centered spinner. */
  skeletonRows?: number;
  /** @deprecated Loading always uses the centered spinner. */
  skeletonShowHeader?: boolean;
};

function ErrorIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function EmptyIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <polyline points="13 2 13 9 20 9" />
    </svg>
  );
}

export default function QueryBoundary({
  isLoading = false,
  isError = false,
  errorMessage,
  isEmpty = false,
  emptyMessage,
  children,
}: QueryBoundaryProps) {
  const { t } = useLanguage();

  if (isLoading) {
    return (
      <div className={styles.loadingWrap} role="status" aria-live="polite" aria-label={t("queryBoundary.loading")}>
        <div className={styles.spinner} aria-hidden />
      </div>
    );
  }

  if (isError) {
    const message = errorMessage?.trim() || t("queryBoundary.errorDefault");
    return (
      <div className={styles.root} role="alert">
        <div className={styles.errorBanner}>
          <span className={styles.errorIcon}>
            <ErrorIcon />
          </span>
          <div className={styles.errorBody}>
            <p className={styles.errorTitle}>{t("queryBoundary.errorTitle")}</p>
            <p className={styles.errorMessage}>{message}</p>
            <p className={styles.errorHint}>{t("queryBoundary.retryHint")}</p>
          </div>
        </div>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className={styles.root}>
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <EmptyIcon />
          </span>
          <p className={styles.emptyMessage}>{emptyMessage?.trim() || t("queryBoundary.emptyDefault")}</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
