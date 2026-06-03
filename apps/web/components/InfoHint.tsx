"use client";

import React, { useId } from "react";
import styles from "./InfoHint.module.css";
import { InfoHintIcon } from "@/components/icons";

export type InfoHintPlacement = "top" | "bottom" | "start" | "end";

export interface InfoHintProps {
  /** Tooltip body shown on hover or keyboard focus. */
  hint: React.ReactNode;
  /** Accessible label for the trigger. Defaults to "More information". */
  label?: string;
  /** Icon size in px. Defaults to 14. */
  size?: number;
  /** Bubble placement relative to the icon. Defaults to "top". */
  placement?: InfoHintPlacement;
  className?: string;
}

const PLACEMENT_CLASS: Record<InfoHintPlacement, string> = {
  top: styles.placementTop ?? "",
  bottom: styles.placementBottom ?? "",
  start: styles.placementStart ?? "",
  end: styles.placementEnd ?? "",
};

/**
 * Reusable info "!" icon with a hover/focus tooltip. Designed to match the
 * platform's outlined icon set and dark tooltip styling. Use anywhere a small
 * inline hint is helpful.
 */
export function InfoHint({
  hint,
  label = "More information",
  size = 14,
  placement = "top",
  className,
}: InfoHintProps) {
  const bubbleId = useId();
  const placementClass = PLACEMENT_CLASS[placement] ?? PLACEMENT_CLASS.top;

  return (
    <span className={`${styles.wrap} ${placementClass} ${className ?? ""}`}>
      <button
        type="button"
        className={styles.trigger}
        aria-label={label}
        aria-describedby={bubbleId}
      >
        <InfoHintIcon size={size} color="currentColor" />
      </button>
      <span id={bubbleId} role="tooltip" className={styles.bubble}>
        {hint}
      </span>
    </span>
  );
}
