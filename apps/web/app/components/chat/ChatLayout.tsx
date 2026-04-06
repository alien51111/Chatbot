"use client";

import React from "react";
import styles from "./ChatLayout.module.css";

interface ChatLayoutProps {
  panel1?: React.ReactNode;
  panel2?: React.ReactNode;
  panel3?: React.ReactNode;
  panel1Title?: string;
  panel2Title?: string;
}

export default function ChatLayout({
  panel1,
  panel2,
  panel3,
  panel1Title = "Options",
  panel2Title = "Conversations",
}: ChatLayoutProps) {
  return (
    <div className={styles.chatLayout}>
      {/* Panel 1 — Options / Filters (~18%) */}
      <div className={styles.panel1} id="chat-panel-filters">
        <div className={styles.panelHeader}>
          <span className={styles.panelTitle}>{panel1Title}</span>
        </div>
        <div className={styles.panelContent}>
          {panel1}
        </div>
      </div>

      {/* Panel 2 — Conversation List (~28%) */}
      <div className={styles.panel2} id="chat-panel-list">
        <div className={styles.panelHeader}>
          <span className={styles.panelTitle}>{panel2Title}</span>
        </div>
        <div className={styles.panelContent}>
          {panel2}
        </div>
      </div>

      {/* Panel 3 — Active Chat (~54%) */}
      <div className={styles.panel3} id="chat-panel-active">
        {panel3}
      </div>
    </div>
  );
}

/* ── Subcomponents for building chat panels ── */

export function FilterGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className={styles.filterGroup}>
      {title && <span className={styles.filterGroupTitle}>{title}</span>}
      {children}
    </div>
  );
}

export function FilterItem({
  label,
  active = false,
  count,
  onClick,
}: {
  label: string;
  active?: boolean;
  count?: number;
  onClick?: () => void;
}) {
  return (
    <button
      className={`${styles.filterItem} ${active ? styles.filterItemActive : ""}`}
      onClick={onClick}
    >
      <span>{label}</span>
      {count !== undefined && <span className={styles.filterCount}>{count}</span>}
    </button>
  );
}

export function ConversationCard({
  name,
  snippet,
  time,
  unread,
  channel,
  active = false,
  ticketId,
  statusPill,
  issueType,
}: {
  name: string;
  snippet: string;
  time: string;
  unread?: number;
  channel: "facebook" | "instagram" | "whatsapp" | "website";
  active?: boolean;
  ticketId?: string;
  statusPill?: React.ReactNode;
  issueType?: string;
}) {
  const channelColors: Record<string, string> = {
    facebook: "var(--channel-facebook)",
    instagram: "var(--channel-instagram)",
    whatsapp: "var(--channel-whatsapp)",
    website: "var(--channel-website)",
  };

  return (
    <div className={`${styles.convCard} ${active ? styles.convCardActive : ""}`}>
      <div className={styles.convCardLeft}>
        <div
          className={styles.channelDot}
          style={{ background: channelColors[channel] }}
          title={channel}
        />
      </div>
      <div className={styles.convCardBody}>
        <div className={styles.convCardTop}>
          <span className={styles.convName}>{name}</span>
          <span className={styles.convTime}>{time}</span>
        </div>
        {ticketId && <span className={styles.convTicket}>{ticketId}</span>}
        <p className={styles.convSnippet}>{snippet}</p>
        {(statusPill || issueType) && (
          <div className={styles.convMeta}>
            {statusPill}
            {issueType && <span className={styles.convIssueTag}>{issueType}</span>}
          </div>
        )}
      </div>
      {unread !== undefined && unread > 0 && (
        <span className={styles.unreadBadge}>{unread}</span>
      )}
    </div>
  );
}

export function ChatHeader({
  name,
  phone,
  channel,
  children,
}: {
  name: string;
  phone?: string;
  channel?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={styles.chatHeader}>
      <div className={styles.chatHeaderInfo}>
        <span className={styles.chatHeaderName}>{name}</span>
        {phone && <span className={styles.chatHeaderPhone}>{phone}</span>}
        {channel && <span className={styles.chatHeaderChannel}>{channel}</span>}
      </div>
      <div className={styles.chatHeaderActions}>{children}</div>
    </div>
  );
}

export function MessageBubble({
  sender,
  text,
  time,
  isAgent = false,
}: {
  sender: string;
  text: string;
  time: string;
  isAgent?: boolean;
}) {
  return (
    <div className={`${styles.msgBubble} ${isAgent ? styles.msgAgent : styles.msgCustomer}`}>
      <span className={styles.msgSender}>{sender}</span>
      <p className={styles.msgText}>{text}</p>
      <span className={styles.msgTime}>{time}</span>
    </div>
  );
}

export function ReplyBox() {
  return (
    <div className={styles.replyBox}>
      <input
        type="text"
        placeholder="Type a message..."
        className={styles.replyInput}
        id="chat-reply-input"
      />
      <div className={styles.replyActions}>
        <button className={styles.replyIconBtn} title="Emoji">😊</button>
        <button className={styles.replyIconBtn} title="Attach">📎</button>
        <button className={styles.replySendBtn} id="chat-send-btn">Send</button>
      </div>
    </div>
  );
}
