"use client";

import { useEffect } from "react";
import styles from "./PageToast.module.css";

type PageToastProps = {
  message: string | null;
  variant?: "error" | "success";
  onDismiss: () => void;
  autoHideMs?: number;
};

export default function PageToast({
  message,
  variant = "error",
  onDismiss,
  autoHideMs = 6000,
}: PageToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, autoHideMs);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, autoHideMs]);

  if (!message) return null;

  return (
    <div className={styles.stack} aria-live="polite">
      <div className={styles.toast} data-variant={variant} role="alert">
        <span className={styles.message}>{message}</span>
        <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Dismiss">
          ×
        </button>
      </div>
    </div>
  );
}
