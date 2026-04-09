"use client";

import React from "react";
import styles from "./page.module.css";
import ChatLayout, {
  FilterGroup,
  FilterItem,
  ConversationCard,
  ChatHeader,
  MessageBubble,
  ReplyBox,
} from "../components/chat/ChatLayout";
import StatusPill from "../components/shared/StatusPill";
import {
  SparklesIcon,
  TransferIcon,
  MoreIcon,
  UsersIcon,
  InboxIcon,
  StarIcon,
  DocumentIcon,
  TrashIcon,
  WarningIcon,
  QuestionIcon,
  ArchiveIcon,
  TrendingUpIcon,
  FileIcon,
  DoubleCheckIcon,
  CheckCircleIcon,
  SearchIcon,
  MenuIcon
} from "../components/icons";

/* ── Ticket ID Generator ── */
function generateTicketId(seed: number): string {
  const base = seed * 2654435761; // Knuth multiplicative hash
  const id = Math.abs(base % 900000) + 100000; // 6-digit number
  return `VT-${id}`;
}

/* Pre-generate stable ticket IDs for each conversation */
const conversationTicketIds = [
  generateTicketId(1),
  generateTicketId(2),
  generateTicketId(3),
  generateTicketId(4),
  generateTicketId(5),
  generateTicketId(6),
];

/* ── Channel Icons for Panel 1 ── */
function FacebookIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  );
}

function InstagramIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
    </svg>
  );
}

function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

export default function CustomerSupportPage() {
  const [isPanel1Visible, setIsPanel1Visible] = React.useState(true);

  const filterPanel = (
    <>
      <FilterGroup title="Menu">
        <FilterItem label="Inbox" active count={18} icon={<InboxIcon size={16} />} />
        <FilterItem label="Important" count={2} icon={<StarIcon size={16} />} />
        <FilterItem label="Drafts" count={1} icon={<FileIcon size={16} />} />
        <FilterItem label="Trash" icon={<TrashIcon size={16} />} />
        <FilterItem label="My Assigned" count={7} icon={<UsersIcon size={16} />} />
        <FilterItem label="Team Queue" count={11} icon={<UsersIcon size={16} />} />
      </FilterGroup>
      <FilterGroup title="All Channels">
        <FilterItem
          label="Facebook"
          count={6}
          icon={<span style={{ color: '#1877F2' }}><FacebookIcon size={16} /></span>}
        />
        <FilterItem
          label="Instagram"
          count={4}
          icon={<span style={{ color: '#E4405F' }}><InstagramIcon size={16} /></span>}
        />
        <FilterItem
          label="WhatsApp"
          count={8}
          icon={<span style={{ color: '#25D366' }}><WhatsAppIcon size={16} /></span>}
        />
      </FilterGroup>
      <FilterGroup title="Status">
        <FilterItem label="All" active icon={<UsersIcon size={16} />} />
        <FilterItem label="Unread" count={5} icon={<InboxIcon size={16} />} />
        <FilterItem label="In Progress" count={8} icon={<TrendingUpIcon size={16} />} />
        <FilterItem label="Resolved" count={12} icon={<CheckCircleIcon size={16} />} />
        <FilterItem label="Escalated" count={3} icon={<TrendingUpIcon size={16} />} />
      </FilterGroup>
      <FilterGroup title="Issue Type">
        <FilterItem label="Complaint" count={4} icon={<WarningIcon size={16} />} />
        <FilterItem label="General Inquiry" count={9} icon={<QuestionIcon size={16} />} />
        <FilterItem label="Loan Follow-up" count={5} icon={<DocumentIcon size={16} />} />
        <FilterItem label="Other" count={2} icon={<ArchiveIcon size={16} />} />
      </FilterGroup>
    </>
  );

  const conversationList = (
    <>
      <div className={styles.convListHeader}>
        <button className={styles.iconBtn} onClick={() => setIsPanel1Visible(prev => !prev)}><MenuIcon size={18} /></button>
        <span className={styles.convListTitle}>All</span>
        <button className={styles.iconBtn}><SearchIcon size={18} /></button>
      </div>
      <ConversationCard
        name="Mohammad Salem"
        snippet="Sure! let me check the other in..."
        time="3m ago"
        channel="whatsapp"
        unread={1}
        avatarUrl="https://i.pravatar.cc/150?u=ma"
      />
      <ConversationCard
        name="Layla Ahmed"
        snippet="Thank you!"
        time="6m ago"
        channel="facebook"
        active
        avatarUrl="https://i.pravatar.cc/150?u=la"
        unread={<DoubleCheckIcon size={14} color="var(--brand-primary)"/>}
      />
      <ConversationCard
        name="Sara Hassan"
        snippet="Let the sky fall"
        time="6m ago"
        channel="instagram"
        avatarUrl="https://i.pravatar.cc/150?u=sh"
      />
      <ConversationCard
        name="Ahmed Kareem"
        snippet="When it crumbles"
        time="44m ago"
        channel="facebook"
        unread={1}
        avatarUrl="https://i.pravatar.cc/150?u=ak"
      />
      <ConversationCard
        name="Noor Ali"
        snippet="We will stand tall"
        time="56m ago"
        channel="whatsapp"
        unread={8}
        avatarUrl="https://i.pravatar.cc/150?u=na"
      />
      <ConversationCard
        name="Zainab Mustafa"
        snippet="Can you help me with this?"
        time="1h ago"
        channel="instagram"
        unread={3}
        avatarUrl="https://i.pravatar.cc/150?u=zm"
      />
    </>
  );

  const [headerMenuOpen, setHeaderMenuOpen] = React.useState(false);

  const activeChat = (
    <>
      <div className={styles.ticketHeader}>
        <ChatHeader
          name="Layla Ahmed"
          phone="07788899988"
          avatarUrl="https://i.pravatar.cc/150?u=la"
          ticketId={conversationTicketIds[1]}
        >
          <button className={styles.iconBtn}><SearchIcon size={20}/></button>
          <div className={styles.headerMenuWrapper}>
            <button className={styles.iconBtn} onClick={() => setHeaderMenuOpen(!headerMenuOpen)}>
              <MoreIcon size={20}/>
            </button>
            {headerMenuOpen && (
              <div className={styles.headerMenu}>
                <button className={styles.headerMenuItem} onClick={() => setHeaderMenuOpen(false)}>Mark Important</button>
                <button className={`${styles.headerMenuItem} ${styles.headerMenuItemDanger}`} onClick={() => setHeaderMenuOpen(false)}>Delete</button>
              </div>
            )}
          </div>
        </ChatHeader>
      </div>

      <div className={styles.messageThread}>
        <MessageBubble sender="Layla Ahmed" text="And one last thing before I forget, what files I need to attach?" time="6:00pm" avatarUrl="https://i.pravatar.cc/150?u=la" />
        <MessageBubble sender="You" text="You just need to attach your ID and some papers that are listed in the requierments list" time="6:00pm" isAgent />
        <MessageBubble sender="Layla Ahmed" text="okay I'll check them later" time="6:00pm" avatarUrl="https://i.pravatar.cc/150?u=la" />
        <MessageBubble sender="You" text="Done preparing your form you can receive it now." time="6:00pm" isAgent />
        
        <div style={{ textAlign: "center", color: 'var(--text-tertiary)', fontSize: 10, margin: 'var(--space-md) 0' }}>Today</div>
        
        <MessageBubble sender="Layla Ahmed" text="Thank you!" time="6:00pm" avatarUrl="https://i.pravatar.cc/150?u=la" />
      </div>

      <ReplyBox />
    </>
  );

  return (
    <div id="customer-support-page">
      <ChatLayout
        panel1={filterPanel}
        panel2={conversationList}
        panel3={activeChat}
        panel1Title="Inbox"
        hidePanel1={!isPanel1Visible}
      />
    </div>
  );
}
