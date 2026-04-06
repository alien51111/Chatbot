import React from "react";
import styles from "./KPICard.module.css";

interface KPICardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  color?: string;
}

export default function KPICard({
  icon,
  label,
  value,
  change,
  changeType = "neutral",
  color,
}: KPICardProps) {
  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.iconWrap} style={color ? { background: `${color}15`, color } : undefined}>
          {icon}
        </div>
        {change && (
          <span className={`${styles.change} ${styles[changeType]}`}>
            {changeType === "positive" ? "↑" : changeType === "negative" ? "↓" : ""} {change}
          </span>
        )}
      </div>
      <div className={styles.value}>{value}</div>
      <div className={styles.label}>{label}</div>
    </div>
  );
}
