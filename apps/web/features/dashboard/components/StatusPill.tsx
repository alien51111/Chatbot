import React from "react";
import styles from "./StatusPill.module.css";

type Status =
  | "qualified"
  | "not-qualified"
  | "pending"
  | "in-progress"
  | "resolved"
  | "escalated";

const statusConfig: Record<Status, { label: string; className: string }> = {
  "qualified": { label: "Qualified", className: "qualified" },
  "not-qualified": { label: "Not Qualified", className: "notQualified" },
  "pending": { label: "Pending", className: "pending" },
  "in-progress": { label: "In Progress", className: "inProgress" },
  "resolved": { label: "Resolved", className: "resolved" },
  "escalated": { label: "Escalated", className: "escalated" },
};

interface StatusPillProps {
  status: Status;
}

export default function StatusPill({ status }: StatusPillProps) {
  const config = statusConfig[status];
  return (
    <span className={`${styles.pill} ${styles[config.className]}`}>
      {config.label}
    </span>
  );
}
