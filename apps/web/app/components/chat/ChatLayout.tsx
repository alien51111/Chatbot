"use client";

import React from "react";
import styles from "./ChatLayout.module.css";
import { ChevronDownIcon } from "../icons";

interface ChatLayoutProps {
  panel1?: React.ReactNode;
  panel2?: React.ReactNode;
  panel3?: React.ReactNode;
  panel1Title?: string;
  panel2Title?: string;
  hidePanel1?: boolean;
  layoutVariant?: "default" | "knowledge";
}

export default function ChatLayout({
  panel1,
  panel2,
  panel3,
  panel1Title = "Options",
  panel2Title = "Conversations",
  hidePanel1 = false,
  layoutVariant = "default",
}: ChatLayoutProps) {
  return (
    <div className={`${styles.chatLayout} ${hidePanel1 ? styles.chatLayoutHidePanel1 : ""} ${layoutVariant === "knowledge" ? styles.layoutKnowledge : ""}`}>
      {/* Panel 1 — Options / Filters (~18%) */}
      {!hidePanel1 && (
        <div className={styles.panel1} id="chat-panel-filters">
          <div className={styles.panelHeader}>
            <span className={styles.panelTitle}>{panel1Title}</span>
          </div>
          <div className={styles.panelContent}>
            {panel1}
          </div>
        </div>
      )}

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
}) {
  const channelLabels: Record<string, { abbr: string; className: string | undefined }> = {
    facebook: { abbr: "FB", className: styles.channelBadgeFb },
    instagram: { abbr: "IG", className: styles.channelBadgeIg },
    whatsapp: { abbr: "WA", className: styles.channelBadgeWa },
    website: { abbr: "WEB", className: styles.channelBadgeWeb },
  };

  const badge = channelLabels[channel];

  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number } | null>(null);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
  };

  const closeMenu = () => {
    setContextMenu(null);
  };

  React.useEffect(() => {
    if (contextMenu) {
      document.addEventListener("click", closeMenu);
      return () => document.removeEventListener("click", closeMenu);
    }
  }, [contextMenu]);

  return (
    <>
      <div 
        className={`${styles.convCard} ${active ? styles.convCardActive : ""}`}
        onContextMenu={handleContextMenu}
      >
        <div className={styles.convCardAvatarWrapper}>
        <div className={styles.convCardAvatar}>
          {avatarUrl ? <img src={avatarUrl} alt={name}/> : avatarInitials || name.charAt(0)}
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
      </div>
      <div className={styles.convCardRight}>
        {unread !== undefined && unread !== 0 && (
          <span className={`${styles.unreadBadge} ${active ? styles.unreadBadgeActive : ""}`}>{unread}</span>
        )}
        {badge && (
          <span className={`${styles.channelBadge} ${badge.className}`}>{badge.abbr}</span>
        )}
      </div>
      </div>
      {contextMenu && (
        <div 
          className={styles.ctxMenuContainer}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {!isAiReview && (
            <>
              <div className={styles.ctxMenuItemWrap}>
                <div className={styles.ctxMenuItem}>Change status <ChevronDownIcon size={14} className={styles.chevronRight} /></div>
                <div className={styles.ctxSubMenu}>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>In Progress</div>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>Resolved</div>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>Escalated</div>
                </div>
              </div>
              <div className={styles.ctxMenuItemWrap}>
                <div className={styles.ctxMenuItem}>Change issue type <ChevronDownIcon size={14} className={styles.chevronRight} /></div>
                <div className={styles.ctxSubMenu}>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>Complaint</div>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>General Inquiry</div>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>Loan Follow-up</div>
                   <div className={styles.ctxSubMenuItem} onClick={closeMenu}>Other</div>
                </div>
              </div>
              <div className={styles.ctxMenuItemWrap}>
                <div className={styles.ctxMenuItem} onClick={closeMenu}>Mark Important</div>
              </div>
            </>
          )}
          <div className={styles.ctxMenuItemWrap}>
            <div className={styles.ctxMenuItem} onClick={closeMenu}>Escalate</div>
          </div>
          <div className={styles.ctxMenuItemWrap}>
            <div className={`${styles.ctxMenuItem} ${styles.ctxMenuItemDanger}`} onClick={closeMenu}>Delete</div>
          </div>
        </div>
      )}
    </>
  );
}

export function ChatHeader({
  name,
  phone,
  channel,
  children,
  avatarUrl,
  ticketId,
}: {
  name: string;
  phone?: string;
  channel?: string;
  children?: React.ReactNode;
  avatarUrl?: string;
  ticketId?: string;
}) {
  return (
    <div className={styles.chatHeader}>
      <div className={styles.chatHeaderLeft}>
        <div className={styles.chatHeaderAvatar}>
          {avatarUrl ? <img src={avatarUrl} alt={name}/> : name.charAt(0)}
        </div>
        <div className={styles.chatHeaderInfo}>
          <span className={styles.chatHeaderName}>{name}</span>
          {phone && <span className={styles.chatHeaderPhone}>{phone}</span>}
        </div>
      </div>
      <div className={styles.chatHeaderActions}>
        {ticketId && <span className={styles.chatHeaderTicketId}>Ticket ID= {ticketId}</span>}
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
  agentName = "Noor",
  avatarUrl,
  onAiClick,
}: {
  sender: string;
  text: string;
  time: string;
  isAgent?: boolean;
  agentName?: string;
  avatarUrl?: string;
  onAiClick?: (text: string) => void;
}) {
  const [aiSummary, setAiSummary] = React.useState<string | null>(null);
  const [aiLoading, setAiLoading] = React.useState(false);

  const handleAiClick = () => {
    if (aiSummary) {
      setAiSummary(null);
      return;
    }
    setAiLoading(true);
    // Simulate AI extracting key info from this message
    setTimeout(() => {
      const summaries: Record<string, string> = {
        "And one last thing before I forget, what files I need to attach?": "📋 Key Info: Customer asking about required document attachments.",
        "You just need to attach your ID and some papers that are listed in the requierments list": "📋 Key Info: Agent advised to attach ID and documents from requirements list.",
        "okay I'll check them later": "📋 Key Info: Customer will review documents later.",
        "Done preparing your form you can receive it now.": "📋 Key Info: Agent completed form preparation — ready for customer pickup.",
        "Thank you!": "📋 Key Info: Customer expressed gratitude. No action needed.",
      };
      setAiSummary(summaries[text] || `📋 Key Info: ${text.slice(0, 60)}...`);
      setAiLoading(false);
    }, 600);
  };

  return (
    <div className={`${styles.msgOuter} ${isAgent ? styles.msgOuterAgent : styles.msgOuterCustomer}`}>
      {!isAgent && (
        <div className={styles.msgHeader}>
          <div className={styles.msgAvatar}>
             {avatarUrl ? <img src={avatarUrl} alt={sender}/> : sender.charAt(0)}
          </div>
          <span className={styles.msgSender}>{sender}</span>
        </div>
      )}
      {isAgent && (
         <div className={styles.msgHeaderAgent}>
           <span className={styles.msgSender}>Agent {agentName}</span>
         </div>
      )}
      <div className={styles.msgBubbleRow}>
        {isAgent && (
          <button
            className={styles.msgAiBtn}
            onClick={handleAiClick}
            title="AI: Extract key info"
          >
            <SparklesIcon size={13} />
          </button>
        )}
        <div className={`${styles.msgBubble} ${isAgent ? styles.msgAgent : styles.msgCustomer}`}>
          <p className={styles.msgText}>{text}</p>
          <span className={styles.msgTime}>{time}</span>
        </div>
        {!isAgent && (
          <button
            className={styles.msgAiBtn}
            onClick={handleAiClick}
            title="AI: Extract key info"
          >
            <SparklesIcon size={13} />
          </button>
        )}
      </div>
      {aiLoading && (
        <div className={`${styles.msgAiSummary} ${isAgent ? styles.msgAiSummaryAgent : ""}`}>
          <span className={styles.aiLoadingDots}>Analyzing…</span>
        </div>
      )}
      {aiSummary && (
        <div className={`${styles.msgAiSummary} ${isAgent ? styles.msgAiSummaryAgent : ""}`}>
          {aiSummary}
        </div>
      )}
    </div>
  );
}

import {
  EmojiIcon,
  MenuIcon,
  BookmarkIcon,
  CameraIcon,
  AttachmentIcon,
  SendIcon,
  SparklesIcon,
  QualificationsIcon,
} from "../icons";

export function ReplyBox() {
  const [qualMenuOpen, setQualMenuOpen] = React.useState(false);

  return (
    <div className={styles.replyBoxContainer}>
      <div className={styles.replyInputLine}>
        <span className={styles.replyEmojiInside}><EmojiIcon size={20} /></span>
        <input
          type="text"
          placeholder="Send your message..."
          className={styles.replyInput}
          id="chat-reply-input"
        />
        <button className={styles.replySendBtn} id="chat-send-btn">
          <SendIcon size={20} />
        </button>
      </div>
      <div className={styles.replyToolsLine}>
        <button className={styles.replyIconBtn} title="Menu"><MenuIcon size={18} /></button>
        <button className={styles.replyIconBtn} title="Bookmark"><BookmarkIcon size={18} /></button>
        <button className={styles.replyIconBtn} title="Camera"><CameraIcon size={18} /></button>
        <button className={styles.replyIconBtn} title="Attach"><AttachmentIcon size={18} /></button>
        <div className={styles.replyQualWrapper}>
          <button className={styles.replyIconBtn} title="Qualification" onClick={() => setQualMenuOpen(!qualMenuOpen)}>
            <QualificationsIcon size={18} />
          </button>
          {qualMenuOpen && (
            <div className={styles.qualMenu}>
              <button className={styles.qualActionBtn}>Mark Qualified</button>
              <button className={`${styles.qualActionBtn} ${styles.qualActionBtnDanger}`}>Mark Not Qualified</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
