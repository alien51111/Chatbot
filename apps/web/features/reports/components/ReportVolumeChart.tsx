"use client";

import React, { useCallback, useRef, useState } from "react";
import type { ReportVolumePoint } from "@/features/reports/services/reportsApi";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import styles from "./reportPanel.module.css";

const LIME = "#c9d63c";

type Props = {
  series: ReportVolumePoint[];
};

function clampTooltip(
  wrap: HTMLElement | null,
  clientX: number,
  clientY: number,
): { left: number; top: number } {
  if (!wrap) return { left: 0, top: 0 };
  const r = wrap.getBoundingClientRect();
  let left = clientX - r.left + 10;
  let top = clientY - r.top - 72;
  if (left + 180 > r.width - 8) left = clientX - r.left - 190;
  if (top < 8) top = 8;
  return { left, top };
}

export function ReportVolumeChart({ series }: Props) {
  const { t, formatNumber } = useLanguage();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ left: number; top: number; point: ReportVolumePoint } | null>(null);

  const vb = { w: 560, h: 220 };
  const pad = { l: 44, r: 20, t: 18, b: 36 };
  const plotW = vb.w - pad.l - pad.r;
  const plotH = vb.h - pad.t - pad.b;
  const maxY = Math.max(...series.map((p) => p.conversations), 1);
  const n = Math.max(1, series.length);
  const step = n > 1 ? plotW / (n - 1) : 0;

  const points = series.map((p, i) => {
    const x = n <= 1 ? pad.l + plotW / 2 : pad.l + i * step;
    const y = pad.t + plotH - (p.conversations / maxY) * plotH;
    return { ...p, x, y };
  });

  const linePath =
    points.length < 2
      ? ""
      : points
          .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x},${p.y}`)
          .join(" ");

  const areaPath =
    points.length < 2
      ? ""
      : `${linePath} L ${points[points.length - 1]!.x},${pad.t + plotH} L ${points[0]!.x},${pad.t + plotH} Z`;

  const showTip = useCallback(
    (e: React.MouseEvent, point: ReportVolumePoint) => {
      const pos = clampTooltip(wrapRef.current, e.clientX, e.clientY);
      setTip({ ...pos, point });
    },
    [],
  );

  if (series.length === 0) {
    return <p className={styles.chartEmpty}>{t("reports.volume.empty")}</p>;
  }

  return (
    <div ref={wrapRef} className={styles.chartInteractive} onMouseLeave={() => setTip(null)}>
      <svg
        className={styles.chartSvg}
        viewBox={`0 0 ${vb.w} ${vb.h}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={t("reports.chart.volumeAria")}
      >
        <defs>
          <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={LIME} stopOpacity="0.35" />
            <stop offset="100%" stopColor={LIME} stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio) => {
          const y = pad.t + plotH * (1 - ratio);
          const tick = Math.round(maxY * ratio);
          return (
            <g key={ratio}>
              <line x1={pad.l} x2={vb.w - pad.r} y1={y} y2={y} stroke="#ecece8" strokeWidth="1" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" className={styles.chartAxisY}>
                {formatNumber(tick)}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill="url(#volumeFill)" />
        <path d={linePath} fill="none" stroke={LIME} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={`${p.label}-${i}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r={14}
              fill="transparent"
              className={styles.chartHit}
              onMouseEnter={(e) => showTip(e, p)}
              onMouseMove={(e) => showTip(e, p)}
            />
            <circle cx={p.x} cy={p.y} r={4.5} fill="#fff" stroke={LIME} strokeWidth="2" />
            <text x={p.x} y={vb.h - 12} textAnchor="middle" className={styles.chartAxis}>
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      {tip ? (
        <div className={styles.chartTooltip} style={{ left: tip.left, top: tip.top }}>
          <div className={styles.chartTooltipTitle}>{tip.point.labelFull}</div>
          <div className={styles.chartTooltipLine}>
            {t("reports.volume.tooltip", { count: formatNumber(tip.point.conversations) })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
