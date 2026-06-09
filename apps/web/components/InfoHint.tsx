"use client";

import React, { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

const VIEWPORT_PAD = 8;
const GAP = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function computePortalPosition(
  triggerRect: DOMRect,
  bubbleRect: DOMRect,
  placement: InfoHintPlacement,
): { top: number; left: number } {
  let top = 0;
  let left = 0;

  switch (placement) {
    case "top":
      top = triggerRect.top - bubbleRect.height - GAP;
      left = triggerRect.left + triggerRect.width / 2 - bubbleRect.width / 2;
      break;
    case "bottom":
      top = triggerRect.bottom + GAP;
      left = triggerRect.left + triggerRect.width / 2 - bubbleRect.width / 2;
      break;
    case "start":
      top = triggerRect.top + triggerRect.height / 2 - bubbleRect.height / 2;
      left = triggerRect.left - bubbleRect.width - GAP;
      break;
    case "end":
      top = triggerRect.top + triggerRect.height / 2 - bubbleRect.height / 2;
      left = triggerRect.right + GAP;
      break;
  }

  const maxLeft = window.innerWidth - bubbleRect.width - VIEWPORT_PAD;
  const maxTop = window.innerHeight - bubbleRect.height - VIEWPORT_PAD;

  return {
    top: clamp(top, VIEWPORT_PAD, Math.max(VIEWPORT_PAD, maxTop)),
    left: clamp(left, VIEWPORT_PAD, Math.max(VIEWPORT_PAD, maxLeft)),
  };
}

/**
 * Reusable info "!" icon with a hover/focus tooltip. The bubble is portaled to
 * document.body with fixed positioning so it is never clipped by overflow panels.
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
  const wrapRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const bubble = bubbleRef.current;
    if (!trigger || !bubble) return;
    setCoords(computePortalPosition(trigger.getBoundingClientRect(), bubble.getBoundingClientRect(), placement));
  }, [placement]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
    const onReposition = () => updatePosition();
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, updatePosition, hint]);

  const show = () => setOpen(true);
  const hide = () => setOpen(false);

  const bubble =
    open && typeof document !== "undefined"
      ? createPortal(
          <span
            id={bubbleId}
            ref={bubbleRef}
            role="tooltip"
            className={`${styles.bubble} ${styles.bubblePortal} ${placementClass} ${coords ? styles.bubbleVisible : styles.bubbleMeasuring}`}
            style={coords ? { top: coords.top, left: coords.left } : { top: 0, left: 0 }}
          >
            {hint}
          </span>,
          document.body,
        )
      : null;

  return (
    <>
      <span
        ref={wrapRef}
        className={`${styles.wrap} ${placementClass} ${className ?? ""}`}
        onMouseEnter={show}
        onMouseLeave={hide}
      >
        <button
          ref={triggerRef}
          type="button"
          className={styles.trigger}
          aria-label={label}
          aria-describedby={open ? bubbleId : undefined}
          onFocus={show}
          onBlur={(e) => {
            if (!wrapRef.current?.contains(e.relatedTarget as Node)) hide();
          }}
        >
          <InfoHintIcon size={size} color="currentColor" />
        </button>
      </span>
      {bubble}
    </>
  );
}
