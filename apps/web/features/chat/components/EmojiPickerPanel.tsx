"use client";

import React from "react";
import styles from "./ChatLayout.module.css";
import { getDefaultEmojiGrid } from "./defaultEmojiPicker";

const EMOJI_GRID = getDefaultEmojiGrid();

export default function EmojiPickerPanel({
  onPick,
  className,
}: {
  onPick: (emoji: string) => void;
  className?: string;
}) {
  return (
    <div className={className ?? styles.replyEmojiPopover} role="listbox" aria-label="Emoji picker">
      {EMOJI_GRID.map((em) => (
        <button key={em} type="button" className={styles.replyEmojiPick} onClick={() => onPick(em)}>
          {em}
        </button>
      ))}
    </div>
  );
}
