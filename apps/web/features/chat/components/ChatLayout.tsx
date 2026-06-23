"use client";

import React from "react";
import styles from "./ChatLayout.module.css";
import {
  ChevronDownIcon,
  EmojiIcon,
  BookmarkIcon,
  AttachmentIcon,
  SendIcon,
  QualificationsIcon,
  PlusIcon,
  MoreIcon,
  PencilIcon,
} from "@/components/icons";
import EmojiPickerPanel from "./EmojiPickerPanel";
import type { SupportIssueType } from "@/features/chat/services/platformConversations";
import type { InboxChannelFilter, SupportIssueFilter, SupportStatusFilter } from "@/features/chat/services/inboxFilters";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useIsNarrowMobile } from "@/hooks/useIsNarrowMobile";

export type ChatMobilePanel = "filters" | "list" | "chat";

/** Context menu actions for support inbox rows (customer-support page). */
export type SupportConversationMenuAction =
  | { type: "setConversationStatus"; status: "unread" | "in_progress" | "resolved" | "escalated" }
  | { type: "setConversationIssue"; issue: SupportIssueType }
  | { type: "markImportant" }
  | { type: "moveToTrash" }
  | { type: "restoreFromTrash" }
  | { type: "applyRowFilters" };

const SAVED_REPLIES_STORAGE_KEY = "kt-vitas-saved-replies";

type SavedReply = { id: string; title: string; body: string };

const DEFAULT_SAVED_REPLIES: SavedReply[] = [
  {
    id: "seed-1",
    title: "Greeting",
    body: "Hello! Thanks for reaching out — how can I help you today?",
  },
  {
    id: "seed-2",
    title: "Documents checklist",
    body: "Please attach a copy of your national ID and any documents listed in the requirements. We’ll review them as soon as they’re uploaded.",
  },
  {
    id: "seed-3",
    title: "Follow-up timing",
    body: "You should hear back from us within one business day. I’ll flag this if we need to speed it up.",
  },
];

function loadSavedReplies(): SavedReply[] {
  if (typeof window === "undefined") return DEFAULT_SAVED_REPLIES;
  try {
    const raw = localStorage.getItem(SAVED_REPLIES_STORAGE_KEY);
    if (raw === null) return DEFAULT_SAVED_REPLIES;
    const parsed = JSON.parse(raw) as SavedReply[];
    if (!Array.isArray(parsed)) return DEFAULT_SAVED_REPLIES;
    return parsed.map((r, i) => ({
      id: typeof r.id === "string" ? r.id : `loaded-${i}`,
      title: typeof r.title === "string" ? r.title : "Reply",
      body: typeof r.body === "string" ? r.body : "",
    })).filter((r) => r.body.length > 0);
  } catch {
    return DEFAULT_SAVED_REPLIES;
  }
}

export type ReplyAttachmentPayload = {
  kind: "image" | "file";
  url: string;
  name: string;
};

interface ChatLayoutProps {
  panel1?: React.ReactNode;
  panel2?: React.ReactNode;
  panel3?: React.ReactNode;
  panel1Title?: string;
  panel2Title?: string;
  hidePanel1?: boolean;
  layoutVariant?: "default" | "knowledge";
  /** When set (e.g. from parent), mobile tab bar syncs to this. */
  mobilePanel?: ChatMobilePanel;
  onMobilePanelChange?: (panel: ChatMobilePanel) => void;
}

export default function ChatLayout({
  panel1,
  panel2,
  panel3,
  panel1Title = "Options",
  panel2Title = "Conversations",
  hidePanel1 = false,
  layoutVariant = "default",
  mobilePanel: mobilePanelControlled,
  onMobilePanelChange,
}: ChatLayoutProps) {
  const mobileMatches = useIsNarrowMobile();
  const [mobilePanelUncontrolled, setMobilePanelUncontrolled] = React.useState<ChatMobilePanel>("list");

  const mobilePanel = mobilePanelControlled ?? mobilePanelUncontrolled;
  const setMobilePanel = (p: ChatMobilePanel) => {
    onMobilePanelChange?.(p);
    if (mobilePanelControlled === undefined) setMobilePanelUncontrolled(p);
  };

  const showFiltersPanel = layoutVariant !== "knowledge" && Boolean(panel1);
  const knowledgeMobile = layoutVariant === "knowledge" && mobileMatches;

  return (
    <div
      className={`${styles.chatLayout} ${hidePanel1 ? styles.chatLayoutHidePanel1 : ""} ${layoutVariant === "knowledge" ? styles.layoutKnowledge : ""} ${mobileMatches ? styles.chatLayoutMobile : ""}`}
    >
      {mobileMatches && showFiltersPanel ? (
        <div className={styles.mobileTabBar} role="tablist" aria-label="Inbox panels">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "filters"}
            className={`${styles.mobileTab} ${mobilePanel === "filters" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobilePanel("filters")}
          >
            Filters
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "list"}
            className={`${styles.mobileTab} ${mobilePanel === "list" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobilePanel("list")}
          >
            Chats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "chat"}
            className={`${styles.mobileTab} ${mobilePanel === "chat" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobilePanel("chat")}
          >
            Thread
          </button>
        </div>
      ) : null}

      {knowledgeMobile ? (
        <div className={styles.mobileTabBar} role="tablist" aria-label="Knowledge panels">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "list"}
            className={`${styles.mobileTab} ${mobilePanel === "list" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobilePanel("list")}
          >
            Library
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "chat"}
            className={`${styles.mobileTab} ${mobilePanel === "chat" ? styles.mobileTabActive : ""}`}
            onClick={() => setMobilePanel("chat")}
          >
            Editor
          </button>
        </div>
      ) : null}

      {/* Panel 1 — Options / Filters (~18%) */}
      {showFiltersPanel ? (
        <div
          className={`${styles.panel1} ${styles.chatPanel} ${hidePanel1 && !mobileMatches ? styles.panelHiddenDesktop : ""} ${mobileMatches && mobilePanel !== "filters" ? styles.chatPanelHiddenMobile : ""}`}
          id="chat-panel-filters"
        >
          <div className={styles.panelHeader}>
            <span className={styles.panelTitle}>{panel1Title}</span>
          </div>
          <div className={styles.panelContent}>
            {panel1}
          </div>
        </div>
      ) : null}

      {/* Panel 2 — Conversation List (~28%) */}
      <div
        className={`${styles.panel2} ${styles.chatPanel} ${
          mobileMatches && !knowledgeMobile && showFiltersPanel && mobilePanel !== "list"
            ? styles.chatPanelHiddenMobile
            : ""
        } ${mobileMatches && knowledgeMobile && mobilePanel !== "list" ? styles.chatPanelHiddenMobile : ""}`}
        id="chat-panel-list"
      >
        <div className={styles.panelHeader}>
          <span className={styles.panelTitle}>{panel2Title}</span>
        </div>
        <div className={styles.panelContent}>
          {panel2}
        </div>
      </div>

      {/* Panel 3 — Active Chat (~54%) */}
      <div
        className={`${styles.panel3} ${styles.chatPanel} ${
          mobileMatches && !knowledgeMobile && showFiltersPanel && mobilePanel !== "chat"
            ? styles.chatPanelHiddenMobile
            : ""
        } ${mobileMatches && knowledgeMobile && mobilePanel !== "chat" ? styles.chatPanelHiddenMobile : ""}`}
        id="chat-panel-active"
      >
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
  icon,
  onClick,
}: {
  label: string;
  active?: boolean;
  count?: React.ReactNode;
  icon?: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.filterItem} ${active ? styles.filterItemActive : ""}`}
      onClick={onClick}
    >
      <div className={styles.filterItemLeft}>
        {icon && <span className={styles.filterItemIcon}>{icon}</span>}
        <span>{label}</span>
      </div>
      {count !== undefined && <span className={`${styles.filterCount} ${active ? styles.filterCountActive : ""}`}>{count}</span>}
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
  avatarInitials,
  avatarUrl,
  isAiReview = false,
  hideSnippet = false,
  onClick,
  contextMeta,
  onSupportContextAction,
  assignee,
  showAssignmentControls = false,
  assignMenuOpen = false,
  onAssignClick,
  assignButtonRef,
  assignButtonLabel = "Assign To",
  reassignButtonLabel = "Reassign",
  unassignedLabel = "Unassigned",
  inTrash = false,
}: {
  name: string;
  snippet: string;
  time: string;
  unread?: React.ReactNode;
  channel: "facebook" | "instagram" | "whatsapp" | "website";
  active?: boolean;
  ticketId?: string;
  statusPill?: React.ReactNode;
  issueType?: string;
  avatarInitials?: string;
  avatarUrl?: string;
  isAiReview?: boolean;
  hideSnippet?: boolean;
  onClick?: () => void;
  contextMeta?: {
    channel: InboxChannelFilter;
    status: SupportStatusFilter;
    issue: SupportIssueFilter;
  };
  onSupportContextAction?: (action: SupportConversationMenuAction) => void;
  assignee?: { id?: string; name: string; initials: string } | null;
  showAssignmentControls?: boolean;
  assignMenuOpen?: boolean;
  onAssignClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  assignButtonRef?: React.RefObject<HTMLButtonElement | null>;
  assignButtonLabel?: string;
  reassignButtonLabel?: string;
  unassignedLabel?: string;
  inTrash?: boolean;
}) {
  const channelLabels: Record<string, { abbr: string; className: string | undefined }> = {
    facebook: { abbr: "FB", className: styles.channelBadgeFb },
    instagram: { abbr: "IG", className: styles.channelBadgeIg },
    whatsapp: { abbr: "WA", className: styles.channelBadgeWa },
    website: { abbr: "WEB", className: styles.channelBadgeWeb },
  };

  const badge = channelLabels[channel];
  const { t } = useLanguage();

  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number } | null>(null);
  const [ctxMenuPos, setCtxMenuPos] = React.useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const ctxMenuRef = React.useRef<HTMLDivElement>(null);

  const openContextMenuAt = (x: number, y: number) => {
    setContextMenu({ x, y });
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openContextMenuAt(e.clientX, e.clientY);
  };

  const handleOverflowClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    openContextMenuAt(rect.left, rect.bottom + 4);
  };

  const closeMenu = () => {
    setContextMenu(null);
  };

  React.useLayoutEffect(() => {
    if (!contextMenu || !ctxMenuRef.current) return;
    const pad = 8;
    const el = ctxMenuRef.current;
    const rect = el.getBoundingClientRect();
    let left = contextMenu.x;
    let top = contextMenu.y;
    if (left + rect.width > window.innerWidth - pad) left = window.innerWidth - rect.width - pad;
    if (top + rect.height > window.innerHeight - pad) top = window.innerHeight - rect.height - pad;
    left = Math.max(pad, left);
    top = Math.max(pad, top);
    setCtxMenuPos({ left, top });
  }, [contextMenu]);

  React.useEffect(() => {
    if (contextMenu) {
      const onDoc = (ev: MouseEvent) => {
        if (ctxMenuRef.current?.contains(ev.target as Node)) return;
        closeMenu();
      };
      document.addEventListener("click", onDoc);
      return () => document.removeEventListener("click", onDoc);
    }
  }, [contextMenu]);

  const runSupportAction = (action: SupportConversationMenuAction) => {
    onSupportContextAction?.(action);
    closeMenu();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!onClick) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick();
    }
  };

  const supportMenu = Boolean(onSupportContextAction && contextMeta && !isAiReview);
  const aiTrashMenu = Boolean(onSupportContextAction && isAiReview);

  return (
    <>
      <div
        className={`${styles.convCard} ${active ? styles.convCardActive : ""} ${onClick ? styles.convCardInteractive : ""}`}
        onContextMenu={handleContextMenu}
        onClick={onClick}
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? handleKeyDown : undefined}
      >
        <div className={styles.convCardAvatarWrapper}>
          <div className={styles.convCardAvatar}>
            {avatarUrl ? <img src={avatarUrl} alt={name} /> : avatarInitials || name.charAt(0)}
          </div>
        </div>
        <div className={styles.convCardBody}>
          <div className={styles.convCardTop}>
            <span className={styles.convName}>{name}</span>
            <span className={styles.convTime}>{time}</span>
          </div>
          {!hideSnippet && <p className={styles.convSnippet}>{snippet}</p>}
          <div className={styles.convBottomWrap}>
            {ticketId && <span className={styles.convTicket}>{ticketId}</span>}
            {(statusPill || issueType) && (
              <div className={styles.convMeta}>
                {statusPill}
                {issueType && <span className={styles.convIssueTag}>{issueType}</span>}
              </div>
            )}
          </div>
          {assignee || showAssignmentControls ? (
            <div className={styles.convAssignRow}>
              {assignee ? (
                <span className={styles.assigneeChip}>
                  <span className={styles.assigneeAvatar}>{assignee.initials}</span>
                  <span className={styles.assigneeName}>{assignee.name}</span>
                </span>
              ) : showAssignmentControls ? (
                <span className={styles.unassignedLabel}>{unassignedLabel}</span>
              ) : null}
              {showAssignmentControls ? (
                <button
                  ref={assignButtonRef}
                  type="button"
                  className={`${styles.assignBtn} ${assignMenuOpen ? styles.assignBtnOpen : ""}`}
                  aria-expanded={assignMenuOpen}
                  aria-haspopup="listbox"
                  onClick={(event) => {
                    event.stopPropagation();
                    onAssignClick?.(event);
                  }}
                >
                  {assignee ? reassignButtonLabel : assignButtonLabel}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className={styles.convCardRight}>
          {(supportMenu || aiTrashMenu) && onSupportContextAction ? (
            <button
              type="button"
              className={styles.convOverflowBtn}
              aria-label={t("chat.moreActions")}
              onClick={handleOverflowClick}
            >
              <MoreIcon size={16} />
            </button>
          ) : null}
          {unread !== undefined && unread !== 0 && (
            <span className={`${styles.unreadBadge} ${active ? styles.unreadBadgeActive : ""}`}>{unread}</span>
          )}
          {badge && <span className={`${styles.channelBadge} ${badge.className}`}>{badge.abbr}</span>}
        </div>
      </div>
      {contextMenu ? (
        <div
          ref={ctxMenuRef}
          className={styles.ctxMenuContainer}
          style={{ top: ctxMenuPos.top, left: ctxMenuPos.left }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.key === "Escape" && closeMenu()}
        >
          {supportMenu ? (
            <>
              <div className={styles.ctxMenuItemWrap}>
                <button type="button" className={styles.ctxMenuItem}>
                  Ticket status
                  <ChevronDownIcon size={14} className={styles.chevronRight} aria-hidden />
                </button>
                <div className={styles.ctxSubMenu} role="menu">
                  {(
                    [
                      ["Unread", { type: "setConversationStatus" as const, status: "unread" as const }],
                      ["In progress", { type: "setConversationStatus" as const, status: "in_progress" as const }],
                      ["Resolved", { type: "setConversationStatus" as const, status: "resolved" as const }],
                      ["Escalated", { type: "setConversationStatus" as const, status: "escalated" as const }],
                    ] as const
                  ).map(([label, action]) => (
                    <button
                      key={label}
                      type="button"
                      className={styles.ctxSubMenuItem}
                      role="menuitem"
                      onClick={() => runSupportAction(action)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.ctxMenuItemWrap}>
                <button type="button" className={styles.ctxMenuItem}>
                  Issue type
                  <ChevronDownIcon size={14} className={styles.chevronRight} aria-hidden />
                </button>
                <div className={styles.ctxSubMenu} role="menu">
                  {(
                    [
                      ["Complaint", { type: "setConversationIssue" as const, issue: "complaint" as const }],
                      ["General inquiry", { type: "setConversationIssue" as const, issue: "general" as const }],
                      ["Loan follow-up", { type: "setConversationIssue" as const, issue: "loan" as const }],
                      ["Other", { type: "setConversationIssue" as const, issue: "other" as const }],
                    ] as const
                  ).map(([label, action]) => (
                    <button
                      key={label}
                      type="button"
                      className={styles.ctxSubMenuItem}
                      role="menuitem"
                      onClick={() => runSupportAction(action)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" className={styles.ctxMenuRowPrimary} onClick={() => runSupportAction({ type: "applyRowFilters" })}>
                Match filters to this chat
              </button>
              <button type="button" className={styles.ctxMenuRow} onClick={() => runSupportAction({ type: "markImportant" })}>
                Mark important
              </button>
            </>
          ) : null}

          {(supportMenu || aiTrashMenu) && onSupportContextAction ? (
            <button
              type="button"
              className={`${styles.ctxMenuRow} ${styles.ctxMenuRowDanger}`}
              onClick={() => runSupportAction({ type: inTrash ? "restoreFromTrash" : "moveToTrash" })}
            >
              {inTrash ? t("support.restoreFromTrash") : t("support.moveToTrash")}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function ChatHeader({
  name,
  phone,
  phoneLabel,
  assigneeLine,
  channel,
  children,
  avatarUrl,
  ticketId,
  onBack,
  onAssigneeClick,
  assigneeButtonRef,
  assignMenuOpen = false,
}: {
  name: string;
  phone?: string;
  /** e.g. "WhatsApp" — shown above the number when provided. */
  phoneLabel?: string;
  /** Current handler, e.g. "Assigned · Ahmed Hassan" or "Unassigned". */
  assigneeLine?: string;
  channel?: string;
  children?: React.ReactNode;
  avatarUrl?: string;
  ticketId?: string;
  onBack?: () => void;
  /** When set, assignee line is tappable (e.g. mobile thread reassign). */
  onAssigneeClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  assigneeButtonRef?: React.RefObject<HTMLButtonElement | null>;
  assignMenuOpen?: boolean;
}) {
  const { t } = useLanguage();
  const displayPhone = phone?.trim();
  return (
    <div className={styles.chatHeader}>
      <div className={styles.chatHeaderLeft}>
        {onBack ? (
          <button type="button" className={styles.chatHeaderBack} onClick={onBack} aria-label="Back to conversations">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
        <div className={styles.chatHeaderAvatar}>
          {avatarUrl ? <img src={avatarUrl} alt={name} /> : name.charAt(0)}
        </div>
        <div className={styles.chatHeaderInfo}>
          <span className={styles.chatHeaderName}>{name}</span>
          {displayPhone && displayPhone !== "—" ? (
            <span className={styles.chatHeaderPhone}>
              {phoneLabel ? <span className={styles.chatHeaderPhoneLabel}>{phoneLabel}: </span> : null}
              {displayPhone}
            </span>
          ) : null}
          {assigneeLine ? (
            onAssigneeClick ? (
              <div className={styles.assignTrigger} data-assign-popover-anchor>
                <button
                  ref={assigneeButtonRef}
                  type="button"
                  className={`${styles.chatHeaderAssignee} ${styles.chatHeaderAssigneeBtn} ${assignMenuOpen ? styles.chatHeaderAssigneeBtnOpen : ""}`}
                  onClick={onAssigneeClick}
                  aria-expanded={assignMenuOpen}
                  aria-haspopup="listbox"
                >
                  <span className={styles.chatHeaderAssigneeText}>{assigneeLine}</span>
                  <PencilIcon size={16} aria-hidden />
                </button>
              </div>
            ) : (
              <span className={styles.chatHeaderAssignee}>{assigneeLine}</span>
            )
          ) : null}
        </div>
      </div>
      <div className={styles.chatHeaderActions}>
        {ticketId && <span className={styles.chatHeaderTicketId}>{t("chat.ticketId", { id: ticketId })}</span>}
        {children}
      </div>
    </div>
  );
}

export function MessageBubble({
  sender,
  text,
  time,
  isAgent = false,
  agentName,
  agentLabel,
  avatarUrl,
  attachmentUrl,
  attachmentKind,
  attachmentName,
  internalOnly = false,
  enableMessageContextMenu = false,
}: {
  sender: string;
  text: string;
  time: string;
  isAgent?: boolean;
  agentName?: string;
  /** When set, shown instead of `Agent {agentName}` (e.g. "Agent Ahmed", "AI"). */
  agentLabel?: string;
  avatarUrl?: string;
  attachmentUrl?: string;
  attachmentKind?: "image" | "file";
  attachmentName?: string;
  internalOnly?: boolean;
  enableMessageContextMenu?: boolean;
}) {
  const { t } = useLanguage();
  const [msgContextMenu, setMsgContextMenu] = React.useState<{ x: number; y: number } | null>(null);
  const [msgMenuPos, setMsgMenuPos] = React.useState({ top: 0, left: 0 });
  const msgMenuRef = React.useRef<HTMLDivElement>(null);

  const copyableText = text.trim() || attachmentName || "";

  const openMsgMenuAt = (x: number, y: number) => {
    setMsgContextMenu({ x, y });
  };

  const handleMessageContextMenu = (e: React.MouseEvent) => {
    if (!enableMessageContextMenu || !copyableText) return;
    e.preventDefault();
    e.stopPropagation();
    openMsgMenuAt(e.clientX, e.clientY);
  };

  const handleMsgOverflowClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!enableMessageContextMenu || !copyableText) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    openMsgMenuAt(rect.left, rect.bottom + 4);
  };

  const closeMsgMenu = () => setMsgContextMenu(null);

  React.useLayoutEffect(() => {
    if (!msgContextMenu || !msgMenuRef.current) return;
    const pad = 8;
    const rect = msgMenuRef.current.getBoundingClientRect();
    let left = msgContextMenu.x;
    let top = msgContextMenu.y;
    if (left + rect.width > window.innerWidth - pad) left = window.innerWidth - rect.width - pad;
    if (top + rect.height > window.innerHeight - pad) top = window.innerHeight - rect.height - pad;
    setMsgMenuPos({ left: Math.max(pad, left), top: Math.max(pad, top) });
  }, [msgContextMenu]);

  React.useEffect(() => {
    if (!msgContextMenu) return;
    const onDoc = (ev: MouseEvent) => {
      if (msgMenuRef.current?.contains(ev.target as Node)) return;
      closeMsgMenu();
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [msgContextMenu]);

  const copyMessage = async () => {
    if (!copyableText) return;
    try {
      await navigator.clipboard.writeText(copyableText);
    } catch {
      /* clipboard may be unavailable */
    }
    closeMsgMenu();
  };

  return (
    <div
      className={`${styles.msgOuter} ${isAgent ? styles.msgOuterAgent : styles.msgOuterCustomer}`}
      onContextMenu={handleMessageContextMenu}
    >
      {!isAgent && (
        <div className={styles.msgHeader}>
          <div className={styles.msgAvatar}>
            {avatarUrl ? <img src={avatarUrl} alt={sender} /> : sender.charAt(0)}
          </div>
          <span className={styles.msgSender}>{sender}</span>
        </div>
      )}
      {isAgent && (
        <div className={styles.msgHeaderAgent}>
          <span className={styles.msgSender}>
            {agentLabel ?? (agentName ? `Agent ${agentName}` : "Agent")}
          </span>
          {internalOnly ? <span className={styles.msgInternalTag}>Internal</span> : null}
        </div>
      )}
      <div className={styles.msgBubbleRow}>
        {enableMessageContextMenu && copyableText ? (
          <button
            type="button"
            className={styles.msgOverflowBtn}
            aria-label={t("chat.moreActions")}
            onClick={handleMsgOverflowClick}
          >
            <MoreIcon size={14} />
          </button>
        ) : null}
        <div
          className={`${styles.msgBubble} ${
            isAgent
              ? internalOnly
                ? styles.msgAgentInternal
                : styles.msgAgent
              : styles.msgCustomer
          }`}
        >
          {attachmentUrl && attachmentKind === "image" ? (
            <div className={styles.msgAttachmentImgWrap}>
              <img src={attachmentUrl} alt={attachmentName || "Attachment"} className={styles.msgAttachmentImg} />
            </div>
          ) : null}
          {attachmentUrl && attachmentKind === "file" ? (
            <a href={attachmentUrl} download={attachmentName} className={styles.msgAttachmentFile} target="_blank" rel="noreferrer">
              📄 {attachmentName || "File"}
            </a>
          ) : null}
          {text ? <p className={styles.msgText}>{text}</p> : null}
          <span className={styles.msgTime}>{time}</span>
        </div>
      </div>
      {msgContextMenu ? (
        <div
          ref={msgMenuRef}
          className={styles.ctxMenuContainer}
          style={{ top: msgMenuPos.top, left: msgMenuPos.left }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button type="button" className={styles.ctxMenuRow} role="menuitem" onClick={() => void copyMessage()}>
            {t("chat.copyMessage")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export type ConversationQualificationStatus = "qualified" | "not_qualified" | null;

export function QualificationActions({
  show = false,
  busy = false,
  currentStatus = null,
  variant = "toolbar",
  onMarkQualified,
  onMarkNotQualified,
  className,
}: {
  show?: boolean;
  busy?: boolean;
  currentStatus?: ConversationQualificationStatus;
  variant?: "toolbar" | "icon";
  onMarkQualified?: () => void;
  onMarkNotQualified?: () => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const [qualMenuOpen, setQualMenuOpen] = React.useState(false);
  const qualWrapRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!qualMenuOpen) return;
    const close = (e: MouseEvent) => {
      if (qualWrapRef.current?.contains(e.target as Node)) return;
      setQualMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [qualMenuOpen]);

  if (!show || (!onMarkQualified && !onMarkNotQualified)) return null;

  const wrapperClass =
    variant === "icon" ? styles.replyQualWrapper : styles.qualToolbarWrapper;
  const menuClass = variant === "icon" ? `${styles.qualMenu} ${styles.qualMenuUp}` : styles.qualMenu;

  return (
    <div className={`${wrapperClass} ${className ?? ""}`} ref={qualWrapRef}>
      <button
        type="button"
        className={variant === "icon" ? styles.replyIconBtn : styles.qualToolbarBtn}
        aria-expanded={qualMenuOpen}
        aria-haspopup="menu"
        title={variant === "icon" ? t("nav.qualifications") : undefined}
        disabled={busy}
        onClick={() => setQualMenuOpen((open) => !open)}
      >
        {variant === "icon" ? <QualificationsIcon size={18} /> : t("qual.actionButton")}
      </button>
      {qualMenuOpen ? (
        <div className={menuClass}>
          <button
            type="button"
            className={`${styles.qualActionBtn} ${currentStatus === "qualified" ? styles.qualActionBtnSelected : ""}`}
            disabled={busy}
            onClick={() => {
              onMarkQualified?.();
              setQualMenuOpen(false);
            }}
          >
            <span className={styles.qualActionCheck} aria-hidden>
              {currentStatus === "qualified" ? "✓" : ""}
            </span>
            {t("qual.markQualified")}
          </button>
          <button
            type="button"
            className={`${styles.qualActionBtn} ${styles.qualActionBtnDanger} ${currentStatus === "not_qualified" ? styles.qualActionBtnSelectedDanger : ""}`}
            disabled={busy}
            onClick={() => {
              onMarkNotQualified?.();
              setQualMenuOpen(false);
            }}
          >
            <span className={`${styles.qualActionCheck} ${styles.qualActionCheckDanger}`} aria-hidden>
              {currentStatus === "not_qualified" ? "✓" : ""}
            </span>
            {t("qual.markNotQualified")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function ReplyBox({
  onSend,
  disabled = false,
  placeholder = "Send your message…",
  showAdminInternalToggle = false,
  showAdminHoverHints = false,
  showQualificationActions = false,
  qualificationCurrentStatus = null,
  onMarkQualified,
  onMarkNotQualified,
  qualificationBusy = false,
}: {
  onSend?: (payload: { text: string; attachments: ReplyAttachmentPayload[]; internalOnly?: boolean }) => void;
  disabled?: boolean;
  placeholder?: string;
  showAdminInternalToggle?: boolean;
  showAdminHoverHints?: boolean;
  showQualificationActions?: boolean;
  qualificationCurrentStatus?: ConversationQualificationStatus;
  onMarkQualified?: () => void;
  onMarkNotQualified?: () => void;
  qualificationBusy?: boolean;
}) {
  const { t } = useLanguage();
  const [text, setText] = React.useState("");
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const [savedOpen, setSavedOpen] = React.useState(false);
  const [savedAddOpen, setSavedAddOpen] = React.useState(false);
  const [savedReplies, setSavedReplies] = React.useState<SavedReply[]>(DEFAULT_SAVED_REPLIES);
  const [newSavedTitle, setNewSavedTitle] = React.useState("");
  const [newSavedBody, setNewSavedBody] = React.useState("");
  const [savedHydrated, setSavedHydrated] = React.useState(false);
  const [attachments, setAttachments] = React.useState<(ReplyAttachmentPayload & { id: string })[]>([]);
  const [internalOnly, setInternalOnly] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const emojiWrapRef = React.useRef<HTMLDivElement>(null);
  const savedWrapRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const attachmentsRef = React.useRef(attachments);
  attachmentsRef.current = attachments;

  React.useEffect(() => {
    setSavedReplies(loadSavedReplies());
    setSavedHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!savedHydrated || typeof window === "undefined") return;
    try {
      localStorage.setItem(SAVED_REPLIES_STORAGE_KEY, JSON.stringify(savedReplies));
    } catch {
      /* ignore quota */
    }
  }, [savedReplies, savedHydrated]);

  React.useEffect(() => {
    return () => {
      attachmentsRef.current.forEach((a) => {
        if (a.url.startsWith("blob:")) URL.revokeObjectURL(a.url);
      });
    };
  }, []);

  React.useEffect(() => {
    if (!emojiOpen) return;
    const close = (e: MouseEvent) => {
      if (emojiWrapRef.current?.contains(e.target as Node)) return;
      setEmojiOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [emojiOpen]);

  React.useEffect(() => {
    if (!savedOpen) return;
    const close = (e: MouseEvent) => {
      if (savedWrapRef.current?.contains(e.target as Node)) return;
      setSavedOpen(false);
      setSavedAddOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [savedOpen]);

  const addFiles = (files: FileList | null, preferImages: boolean) => {
    if (!files?.length) return;
    const newOnes: (ReplyAttachmentPayload & { id: string })[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      const isImage = preferImages || file.type.startsWith("image/");
      const url = URL.createObjectURL(file);
      newOnes.push({
        id: `${Date.now()}-${i}-${file.name}`,
        kind: isImage ? "image" : "file",
        url,
        name: file.name,
      });
    }
    setAttachments((prev) => [...prev, ...newOnes]);
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const att = prev.find((p) => p.id === id);
      if (att?.url.startsWith("blob:")) URL.revokeObjectURL(att.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  const insertAtCursor = (insertion: string) => {
    const el = textareaRef.current;
    if (el) {
      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const next = text.slice(0, start) + insertion + text.slice(end);
      setText(next);
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + insertion.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      setText((t) => t + insertion);
    }
  };

  const insertEmoji = (emoji: string) => {
    insertAtCursor(emoji);
    setEmojiOpen(false);
  };

  const insertSavedReply = (body: string) => {
    insertAtCursor(body);
    /* keep panel open so the same reply can be inserted again */
  };

  const removeSavedReply = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedReplies((prev) => prev.filter((r) => r.id !== id));
  };

  const openAddSavedForm = () => {
    setSavedAddOpen(true);
    const t = text.trim();
    setNewSavedBody(t);
    setNewSavedTitle(t ? t.slice(0, 56) + (t.length > 56 ? "…" : "") : "");
  };

  const saveNewReply = () => {
    const body = newSavedBody.trim();
    if (!body) return;
    const title =
      newSavedTitle.trim() ||
      body.slice(0, 48) + (body.length > 48 ? "…" : "");
    setSavedReplies((prev) => [...prev, { id: `sr-${Date.now()}`, title, body }]);
    setNewSavedTitle("");
    setNewSavedBody("");
    setSavedAddOpen(false);
  };

  const cancelAddSaved = () => {
    setSavedAddOpen(false);
    setNewSavedTitle("");
    setNewSavedBody("");
  };

  const send = () => {
    const t = text.trim();
    if ((!t && attachments.length === 0) || disabled) return;
    onSend?.({
      text: t,
      attachments: attachments.map(({ kind, url, name }) => ({ kind, url, name })),
      internalOnly: showAdminInternalToggle ? internalOnly : undefined,
    });
    setText("");
    attachments.forEach((a) => {
      if (a.url.startsWith("blob:")) URL.revokeObjectURL(a.url);
    });
    setAttachments([]);
    setEmojiOpen(false);
    setSavedOpen(false);
    setSavedAddOpen(false);
    setInternalOnly(false);
  };

  const internalNoteHint = t("chat.internalNoteTooltip");

  return (
    <div className={styles.replyBoxOuter}>
      {showAdminInternalToggle ? (
        <button
          type="button"
          className={`${styles.replyNoteBtn} ${internalOnly ? styles.replyNoteBtnActive : ""} ${showAdminHoverHints ? styles.replyNoteHoverTip : ""}`}
          onClick={() => setInternalOnly((value) => !value)}
          disabled={disabled}
          aria-pressed={internalOnly}
          data-hover-tip={showAdminHoverHints ? internalNoteHint : undefined}
          aria-label={`${t("chat.internalNote")}. ${internalNoteHint}`}
        >
          {t("chat.internalNote")}
        </button>
      ) : null}
      <div className={`${styles.replyBoxContainer} ${internalOnly ? styles.replyBoxContainerInternal : ""}`}>
      {attachments.length > 0 ? (
        <div className={styles.replyAttachmentsRow}>
          {attachments.map((a) => (
            <div key={a.id} className={styles.replyAttachmentChip}>
              {a.kind === "image" ? <img src={a.url} alt="" className={styles.replyAttachmentThumb} /> : <span className={styles.replyAttachmentFileLabel}>{a.name}</span>}
              <button type="button" className={styles.replyAttachmentRemove} onClick={() => removeAttachment(a.id)} aria-label="Remove attachment">
                ×
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className={styles.replyInputLine}>
        <div className={styles.replyEmojiWrap} ref={emojiWrapRef}>
          <button
            type="button"
            className={styles.replyEmojiBtn}
            onClick={(e) => {
              e.stopPropagation();
              setEmojiOpen((o) => !o);
              setSavedOpen(false);
              setSavedAddOpen(false);
            }}
            aria-label="Emoji"
            aria-expanded={emojiOpen}
          >
            <EmojiIcon size={20} />
          </button>
          {emojiOpen ? <EmojiPickerPanel onPick={insertEmoji} /> : null}
        </div>
        <textarea
          ref={textareaRef}
          rows={1}
          placeholder={placeholder}
          className={styles.replyTextarea}
          id="chat-reply-input"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button type="button" className={styles.replySendBtn} id="chat-send-btn" onClick={send} disabled={disabled} aria-label="Send">
          <SendIcon size={20} />
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.doc,.docx,.txt"
        className={styles.replyFileHidden}
        multiple
        onChange={(e) => {
          addFiles(e.target.files, false);
          e.target.value = "";
        }}
      />
      <div className={styles.replyToolsLine}>
        <div className={styles.replySavedWrap} ref={savedWrapRef}>
          <button
            type="button"
            className={styles.replyIconBtn}
            title="Saved replies"
            aria-label="Saved replies"
            aria-expanded={savedOpen}
            onClick={(e) => {
              e.stopPropagation();
              setSavedOpen((o) => !o);
              setEmojiOpen(false);
              if (savedOpen) setSavedAddOpen(false);
            }}
          >
            <BookmarkIcon size={18} />
          </button>
          {savedOpen ? (
            <div className={styles.replySavedPopover} role="dialog" aria-label="Saved replies">
              <div className={styles.replySavedHeader}>
                <span className={styles.replySavedHeading}>{t("chat.savedReplies")}</span>
                <button
                  type="button"
                  className={styles.replySavedPlusBtn}
                  title="Add reply"
                  aria-label="Add saved reply"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (savedAddOpen) {
                      cancelAddSaved();
                    } else {
                      openAddSavedForm();
                    }
                  }}
                >
                  <PlusIcon size={18} />
                </button>
              </div>
              {savedAddOpen ? (
                <div className={styles.replySavedAddForm} onMouseDown={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    className={styles.replyScopedInput}
                    placeholder="Short title (optional)"
                    value={newSavedTitle}
                    onChange={(e) => setNewSavedTitle(e.target.value)}
                  />
                  <textarea
                    className={styles.replyScopedTextarea}
                    placeholder="Reply text"
                    rows={3}
                    value={newSavedBody}
                    onChange={(e) => setNewSavedBody(e.target.value)}
                  />
                  <div className={styles.replySavedFormActions}>
                    <button type="button" className={styles.replySavedSaveBtn} onClick={saveNewReply}>
                      Save
                    </button>
                    <button type="button" className={styles.replySavedCancelBtn} onClick={cancelAddSaved}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
              <div className={styles.replySavedList}>
                {savedReplies.length === 0 ? (
                  <p className={styles.replySavedEmpty}>{t("chat.noSavedReplies")}</p>
                ) : (
                  savedReplies.map((r) => (
                    <div key={r.id} className={styles.replySavedRow}>
                      <button
                        type="button"
                        className={styles.replySavedRowMain}
                        onClick={() => insertSavedReply(r.body)}
                        title="Insert into message"
                      >
                        <span className={styles.replySavedRowTitle}>{r.title}</span>
                        <span className={styles.replySavedRowPreview}>{r.body}</span>
                      </button>
                      <button
                        type="button"
                        className={styles.replySavedRowDelete}
                        aria-label={`Delete ${r.title}`}
                        onClick={(e) => removeSavedReply(r.id, e)}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>
        <button type="button" className={styles.replyIconBtn} title="Attach file" onClick={() => fileInputRef.current?.click()}>
          <AttachmentIcon size={18} />
        </button>
        <QualificationActions
          show={showQualificationActions}
          variant="icon"
          busy={qualificationBusy}
          currentStatus={qualificationCurrentStatus}
          onMarkQualified={onMarkQualified}
          onMarkNotQualified={onMarkNotQualified}
        />
      </div>
      </div>
    </div>
  );
}
