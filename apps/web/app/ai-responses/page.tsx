"use client";

import React, { useState } from "react";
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
import { SparklesIcon, PlusIcon } from "../components/icons";

export default function AIResponsesPage() {
  const [mode, setMode] = useState<"chat" | "knowledge">("chat");

  const filterPanel = (
    <>
      <FilterGroup>
        <FilterItem label="Inbox" active count={24} />
        <FilterItem label="Important" count={3} />
        <FilterItem label="Drafts" count={0} />
        <FilterItem label="Trash" />
      </FilterGroup>
      <FilterGroup title="Channels">
        <FilterItem label="All Channels" active />
        <FilterItem label="Facebook" count={8} />
        <FilterItem label="Instagram" count={5} />
        <FilterItem label="WhatsApp" count={11} />
      </FilterGroup>
      <div className={styles.knowledgeBtn}>
        <button
          className={styles.manageKBBtn}
          onClick={() => setMode(mode === "chat" ? "knowledge" : "chat")}
          id="manage-ai-knowledge"
        >
          <SparklesIcon size={16} />
          <span>{mode === "chat" ? "Manage AI Knowledge" : "Back to Chats"}</span>
        </button>
      </div>
    </>
  );

  const conversationList = mode === "chat" ? (
    <>
      <div className={styles.filterChips}>
        <button className={styles.chipActive}>All</button>
        <button className={styles.chip}>Unread</button>
        <button className={styles.chip}>Starred</button>
        <button className={styles.chip}>Assigned</button>
      </div>
      <ConversationCard name="Ahmed Hassan" snippet="مرحباً، أريد الاستفسار عن القروض..." time="2 min" channel="whatsapp" unread={2} active />
      <ConversationCard name="Sara Al-Jabouri" snippet="What are the loan requirements?" time="15 min" channel="facebook" />
      <ConversationCard name="Omar Ibrahim" snippet="Can I apply for a loan online?" time="1h" channel="instagram" />
      <ConversationCard name="Fatima Noor" snippet="أين أقرب فرع لكم؟" time="2h" channel="whatsapp" unread={1} />
      <ConversationCard name="Ali Karim" snippet="I need information about microloans" time="3h" channel="facebook" />
    </>
  ) : (
    <>
      <div className={styles.kbHeader}>
        <span className={styles.kbTitle}>Knowledge Base Entries</span>
        <button className={styles.addKBBtn} id="add-knowledge-entry">
          <PlusIcon size={14} /> Add New
        </button>
      </div>
      {[
        { name: "Loan Products FAQ", type: "FAQ", status: "active", date: "Mar 28, 2026" },
        { name: "Company Profile", type: "Company Profile", status: "active", date: "Mar 15, 2026" },
        { name: "Branch Locations", type: "Workflow", status: "active", date: "Mar 10, 2026" },
        { name: "Qualification Criteria", type: "FAQ", status: "inactive", date: "Feb 20, 2026" },
      ].map((entry, i) => (
        <div key={i} className={styles.kbEntry}>
          <div className={styles.kbEntryInfo}>
            <span className={styles.kbEntryName}>{entry.name}</span>
            <span className={styles.kbEntryMeta}>{entry.type} · {entry.date}</span>
          </div>
          <span className={`${styles.kbStatus} ${entry.status === "active" ? styles.kbActive : styles.kbInactive}`}>
            {entry.status}
          </span>
        </div>
      ))}
    </>
  );

  const activeChat = mode === "chat" ? (
    <>
      <ChatHeader name="Ahmed Hassan" phone="+964 770 123 4567" channel="WhatsApp">
        <button className={styles.aiSummarizeBtn} id="ai-summarize">
          <SparklesIcon size={14} /> AI Summarize
        </button>
        <StatusPill status="qualified" />
      </ChatHeader>
      <div className={styles.messageThread}>
        <MessageBubble sender="Ahmed" text="مرحباً، أريد الاستفسار عن القروض المتاحة لأصحاب المشاريع الصغيرة" time="10:24 AM" />
        <MessageBubble sender="Layla (AI)" text="مرحباً أحمد! يسعدني مساعدتك. لدينا عدة برامج تمويلية لأصحاب المشاريع الصغيرة. هل تريد معرفة المزيد عن شروط التأهل للقرض؟" time="10:24 AM" isAgent />
        <MessageBubble sender="Ahmed" text="نعم، ما هي الشروط المطلوبة؟" time="10:25 AM" />
        <MessageBubble sender="Layla (AI)" text="للتأهل للقرض، تحتاج إلى: 1) أن يكون عمرك 21 سنة فأكثر 2) أن يكون مشروعك قائماً منذ سنتين على الأقل 3) وجود كفيل 4) أن تكون ضمن المنطقة الجغرافية المعتمدة. هل تريد التقديم الآن؟" time="10:25 AM" isAgent />
      </div>
      <div className={styles.quickActions}>
        <button className={styles.actionBtn}>Mark Qualified</button>
        <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`}>Mark Not Qualified</button>
        <button className={styles.actionBtn}>Transfer to Branch</button>
        <button className={styles.actionBtn}>Escalate to Support</button>
      </div>
      <ReplyBox />
    </>
  ) : (
    <div className={styles.kbEditor}>
      <h3 className={styles.kbEditorTitle}>Knowledge Base Entry Editor</h3>
      <div className={styles.kbEditorForm}>
        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Dataset Name</label>
          <input type="text" className={styles.formInput} placeholder="Enter dataset name..." />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Data Type</label>
          <select className={styles.formSelect}>
            <option>FAQ</option>
            <option>Company Profile</option>
            <option>Workflow</option>
            <option>Other</option>
          </select>
        </div>
        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Upload Knowledge Data</label>
          <div className={styles.uploadArea}>
            <span className={styles.uploadText}>Drag & drop JSON file or plain text here</span>
            <button className={styles.uploadBtn}>Browse Files</button>
          </div>
        </div>
        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Preview</label>
          <div className={styles.previewPane}>
            <span className={styles.previewPlaceholder}>Upload a file to see how Layla will use this data...</span>
          </div>
        </div>
        <div className={styles.formActions}>
          <button className={styles.saveBtn}>Save</button>
          <button className={styles.cancelBtn}>Cancel</button>
        </div>
      </div>
    </div>
  );

  return (
    <div id="ai-responses-page">
      <ChatLayout
        panel1={filterPanel}
        panel2={conversationList}
        panel3={activeChat}
        panel1Title={mode === "chat" ? "Filters" : "Knowledge Base"}
        panel2Title={mode === "chat" ? "AI Conversations" : "Entries"}
      />
    </div>
  );
}
