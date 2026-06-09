"use client";

import React from "react";
import type { ReportPdfFunnelRow } from "@/features/reports/services/reportsApi";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import styles from "./reportPanel.module.css";

const STAGE_KEYS: Record<ReportPdfFunnelRow["stageKey"], TranslationKey> = {
  entered: "reports.funnel.entered",
  completed: "reports.funnel.completed",
  qualified: "reports.funnel.qualified",
  loanAccepted: "reports.funnel.loanAccepted",
};

type Props = {
  rows: ReportPdfFunnelRow[];
  compact?: boolean;
};

export function ReportQualificationFunnel({ rows, compact = false }: Props) {
  const { t, formatNumber } = useLanguage();
  const maxTotal = Math.max(...rows.map((r) => r.total), 1);

  return (
    <div className={`${styles.funnelWrap} ${compact ? styles.funnelWrapCompact : ""}`}>
      {rows.map((row, index) => {
        const widthPct = Math.max(12, Math.round((row.total / maxTotal) * 100));
        return (
          <div key={row.stageKey} className={styles.funnelStep}>
            <div className={styles.funnelStepMeta}>
              <span className={styles.funnelStepIndex}>{index + 1}</span>
              <div className={styles.funnelStepText}>
                <span className={styles.funnelStepLabel}>{t(STAGE_KEYS[row.stageKey])}</span>
                <span className={styles.funnelStepSub}>
                  {t("reports.funnel.ofEntered", { pct: row.pctDisplay })}
                </span>
              </div>
              <strong className={styles.funnelStepTotal}>{formatNumber(row.total)}</strong>
            </div>
            <div className={styles.funnelTrack}>
              <div className={styles.funnelFill} style={{ width: `${widthPct}%` }} />
            </div>
            {!compact ? (
              <div className={styles.funnelChannels}>
                <span>WA {formatNumber(row.whatsapp)}</span>
                <span>FB {formatNumber(row.facebook)}</span>
                <span>IG {formatNumber(row.instagram)}</span>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
