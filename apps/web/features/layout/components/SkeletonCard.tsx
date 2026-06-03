"use client";

import React, { useMemo } from "react";
import styles from "./SkeletonCard.module.css";

export type SkeletonCardProps = {
  rows?: number;
  showHeader?: boolean;
};

export default function SkeletonCard({ rows = 4, showHeader = true }: SkeletonCardProps) {
  const rowKeys = useMemo(
    () => Array.from({ length: Math.max(1, rows) }, (_, index) => `row-${index}`),
    [rows],
  );

  return (
    <div className={styles.card} role="status" aria-live="polite" aria-busy="true">
      {showHeader ? (
        <div className={`${styles.headerBar} animate-pulse`} aria-hidden />
      ) : null}
      <div className={styles.body}>
        {rowKeys.map((key, index) => (
          <div
            key={key}
            className={`${styles.rowBar} animate-pulse`}
            style={{ width: `${Math.max(45, 92 - index * 8)}%` }}
            aria-hidden
          />
        ))}
      </div>
      <span className={styles.srOnly}>Loading…</span>
    </div>
  );
}
