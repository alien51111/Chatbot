"use client";

import React, { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import styles from "./reportPanel.module.css";

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const BAND_KEYS = ["morning", "midday", "afternoon", "evening"] as const;
const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;

function dayLabel(dayIndex: number, t: (key: `reports.heatmap.day.${typeof DAY_KEYS[number]}`) => string) {
  const key = DAY_KEYS[dayIndex] ?? "sun";
  return t(`reports.heatmap.day.${key}`);
}

type Props = {
  grid: number[][];
  max: number;
};

export function ReportPeakHeatmap({ grid, max }: Props) {
  const { t, formatNumber } = useLanguage();
  const [tip, setTip] = useState<{ day: string; band: string; count: number } | null>(null);
  const peakMax = Math.max(1, max);

  return (
    <div className={styles.heatmapCard}>
      <div className={styles.heatmapGrid}>
        <div className={styles.heatmapCorner} aria-hidden />
        {DAY_ORDER.map((dayIndex) => (
          <div key={dayIndex} className={styles.heatmapDayHead}>
            {dayLabel(dayIndex, t)}
          </div>
        ))}
        {BAND_KEYS.map((bandKey, bandIndex) => (
          <React.Fragment key={bandKey}>
            <div className={styles.heatmapBandHead}>{t(`reports.heatmap.band.${bandKey}`)}</div>
            {DAY_ORDER.map((dayIndex) => {
              const count = grid[bandIndex]?.[dayIndex] ?? 0;
              const intensity = count / peakMax;
              return (
                <div
                  key={`${bandKey}-${dayIndex}`}
                  className={styles.heatmapCell}
                  style={{
                    background: `rgba(201, 214, 60, ${0.08 + intensity * 0.72})`,
                    borderColor: intensity > 0.55 ? "rgba(201, 214, 60, 0.65)" : "#e5e5e0",
                  }}
                  onMouseEnter={() =>
                    setTip({
                      day: dayLabel(dayIndex, t),
                      band: t(`reports.heatmap.band.${bandKey}`),
                      count,
                    })
                  }
                  onMouseLeave={() => setTip(null)}
                >
                  {count > 0 ? <span className={styles.heatmapCellVal}>{formatNumber(count)}</span> : null}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      {tip ? (
        <p className={styles.heatmapTip}>
          <strong>{tip.day}</strong> · {tip.band} — {t("reports.heatmap.count", { count: formatNumber(tip.count) })}
        </p>
      ) : (
        <p className={styles.heatmapTipMuted}>{t("reports.heatmap.caption")}</p>
      )}
    </div>
  );
}
