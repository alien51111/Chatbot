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
import { SparklesIcon, TransferIcon, MoreIcon } from "../components/icons";

export default function CustomerSupportPage() {
  const filterPanel = (
    <>
      <FilterGroup>
        <FilterItem label="Inbox" active count={18} />
        <FilterItem label="Important" count={2} />
        <FilterItem label="Drafts" count={1} />
        <FilterItem label="Trash" />
        <FilterItem label="My Assigned" count={7} />
        <FilterItem label="Team Queue" count={11} />
      </FilterGroup>
      <FilterGroup title="Status">
        <FilterItem label="All" active />
        <FilterItem label="Unread" count={5} />
        <FilterItem label="In Progress" count={8} />
        <FilterItem label="Resolved" count={12} />
        <FilterItem label="Escalated" count={3} />
      </FilterGroup>
      <FilterGroup title="Issue Type">
        <FilterItem label="Complaint" count={4} />
        <FilterItem label="General Inquiry" count={9} />
        <FilterItem label="Loan Follow-up" count={5} />
        <FilterItem label="Other" count={2} />
      </FilterGroup>
    </>
  );

  const conversationList = (
    <>
      <div className={styles.filterChips}>
        <button className={styles.chipActive}>All</button>
        <button className={styles.chip}>Unread</button>
        <button className={styles.chip}>Starred</button>
      </div>
      <ConversationCard
        name="Zaid Ibrahim"
        snippet="I have a complaint about the loan process..."
        time="5 min"
        channel="whatsapp"
        unread={1}
        active
        ticketId="#00412"
        statusPill={<StatusPill status="in-progress" />}
        issueType="Complaint"
      />
      <ConversationCard
        name="Layla Mohammed"
        snippet="When will my application be reviewed?"
        time="30 min"
        channel="facebook"
        ticketId="#00411"
        statusPill={<StatusPill status="in-progress" />}
        issueType="Loan Follow-up"
      />
      <ConversationCard
        name="Hassan Al-Rawi"
        snippet="I need help with my account"
        time="1h"
        channel="instagram"
        ticketId="#00410"
        statusPill={<StatusPill status="escalated" />}
        issueType="General Inquiry"
      />
      <ConversationCard
        name="Maryam Khalil"
        snippet="Thank you for resolving my issue!"
        time="2h"
        channel="whatsapp"
        ticketId="#00409"
        statusPill={<StatusPill status="resolved" />}
        issueType="Complaint"
      />
      <ConversationCard
        name="Tariq Salman"
        snippet="I want to follow up on my loan application..."
        time="3h"
        channel="facebook"
        ticketId="#00408"
        statusPill={<StatusPill status="in-progress" />}
        issueType="Loan Follow-up"
      />
    </>
  );

  const activeChat = (
    <>
      <div className={styles.ticketHeader}>
        <ChatHeader name="Zaid Ibrahim" phone="+964 770 999 8888" channel="WhatsApp">
          <div className={styles.ticketMeta}>
            <span className={styles.ticketId}>#00412</span>
            <StatusPill status="in-progress" />
            <span className={styles.issueTag}>Complaint</span>
          </div>
        </ChatHeader>
        <div className={styles.headerActions}>
          <button className={styles.transferBtn}>
            <TransferIcon size={14} /> Transfer
          </button>
          <button className={styles.aiSummarizeBtn}>
            <SparklesIcon size={14} /> AI Summarize
          </button>
          <button className={styles.moreBtn}>
            <MoreIcon size={16} />
          </button>
        </div>
      </div>

      <div className={styles.messageThread}>
        <MessageBubble sender="Zaid" text="I submitted my loan application two weeks ago and haven't heard back. This is very frustrating!" time="10:15 AM" />
        <MessageBubble sender="Layla (AI)" text="I understand your frustration, Zaid. Let me connect you with a support agent who can look into your application status." time="10:15 AM" isAgent />
        <MessageBubble sender="Noor (Agent)" text="Hello Zaid, I apologize for the delay. Let me check your application status right away. Can you confirm your application reference number?" time="10:18 AM" isAgent />
        <MessageBubble sender="Zaid" text="Yes, it's VIT-2026-0412. I applied at the Baghdad Central branch." time="10:20 AM" />
      </div>

      <div className={styles.agentActions}>
        <button className={styles.actionBtn}>Mark Qualified</button>
        <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`}>Mark Not Qualified</button>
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
        panel1Title="Support Filters"
        panel2Title="Tickets"
      />
    </div>
  );
}
