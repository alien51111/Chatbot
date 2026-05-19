"use client";

import React from "react";
import Image from "next/image";
import styles from "./flowChatUi.module.css";
import { SendIcon } from "../components/icons";

export function FlowChatBubble({
  role,
  children,
  dir,
}: {
  role: "bot" | "user" | "system";
  children: React.ReactNode;
  dir?: "auto" | "ltr" | "rtl";
}) {
  if (role === "system") {
    return (
      <div className={styles.systemBanner} dir={dir}>
        {children}
      </div>
    );
  }
  return (
    <div
      className={`${styles.bubble} ${role === "bot" ? styles.bubbleBot : styles.bubbleUser}`}
      dir={dir}
    >
      {children}
    </div>
  );
}

export function FlowChatChoiceButton({
  children,
  onClick,
  disabled,
  variant = "primary",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
}) {
  return (
    <button
      type="button"
      className={`${styles.choiceBtn} ${variant === "secondary" ? styles.choiceBtnSecondary : ""}`}
      onClick={onClick}
      disabled={disabled}
      dir="auto"
    >
      {children}
    </button>
  );
}

export function FlowChatShell({
  layout = "panel",
  toolbarTitle,
  toolbarSub,
  onClose,
  onRestart,
  restartLabel = "Restart",
  closeLabel = "Close",
  transcript,
  actionDock,
  composerLocked = true,
  composerValue = "",
  onComposerChange,
  onComposerSend,
  composerPlaceholder = "Type a message…",
  endRef,
}: {
  layout?: "panel" | "modal";
  toolbarTitle?: string;
  toolbarSub?: string;
  onClose: () => void;
  onRestart?: () => void;
  restartLabel?: string;
  closeLabel?: string;
  transcript: React.ReactNode;
  actionDock?: React.ReactNode;
  composerLocked?: boolean;
  composerValue?: string;
  onComposerChange?: (value: string) => void;
  onComposerSend?: () => void;
  composerPlaceholder?: string;
  endRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const shell = (
    <div className={layout === "modal" ? styles.modalFrame : styles.panelFrame} role="document">
      <header className={styles.toolbar}>
        <button type="button" className={styles.toolbarBtn} onClick={onClose} aria-label={closeLabel}>
          ← {closeLabel}
        </button>
        <div className={styles.toolbarCenter}>
          {toolbarTitle ? <p className={styles.toolbarTitle}>{toolbarTitle}</p> : null}
          {toolbarSub ? <p className={styles.toolbarSub}>{toolbarSub}</p> : null}
        </div>
        {onRestart ? (
          <button type="button" className={styles.toolbarBtn} onClick={onRestart}>
            {restartLabel}
          </button>
        ) : (
          <span className={styles.toolbarSpacer} aria-hidden />
        )}
      </header>

      <div className={styles.chatBody}>
        <header className={styles.chatHeader}>
          <div className={styles.avatarWrap}>
            <Image
              src="/Vitas.png"
              alt=""
              width={40}
              height={40}
              className={styles.avatarImg}
              priority
            />
          </div>
          <div className={styles.chatHeaderText}>
            <span className={styles.chatBrand}>Vitas</span>
            <span className={styles.chatStatus}>Online</span>
          </div>
        </header>

        <div className={styles.transcript} aria-live="polite">
          {transcript}
          {endRef ? <div ref={endRef} className={styles.transcriptEnd} /> : null}
        </div>

        {actionDock ? <div className={styles.actionDock}>{actionDock}</div> : null}

        <footer className={styles.composer}>
          <input
            type="text"
            className={`${styles.composerInput} ${composerLocked ? styles.composerInputLocked : ""}`}
            value={composerValue}
            onChange={(e) => onComposerChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (!composerLocked && e.key === "Enter") onComposerSend?.();
            }}
            placeholder={composerPlaceholder}
            readOnly={composerLocked}
            aria-label="Message input"
          />
          <button
            type="button"
            className={styles.composerSend}
            disabled={composerLocked || !String(composerValue).trim()}
            onClick={onComposerSend}
            aria-label="Send message"
          >
            <SendIcon size={18} color={composerLocked ? "#9ca3af" : "#1a1a1a"} />
          </button>
        </footer>
      </div>
    </div>
  );

  if (layout === "modal") {
    return shell;
  }
  return <div className={styles.panelRoot}>{shell}</div>;
}

export function FlowChatModal({
  onBackdropClick,
  ariaLabelledBy,
  children,
}: {
  onBackdropClick: () => void;
  ariaLabelledBy?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.backdrop} role="presentation" onClick={onBackdropClick}>
      <div
        className={styles.modalDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
