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
import {
  SparklesIcon,
  PlusIcon,
  InboxIcon,
  StarIcon,
  FileIcon,
  TrashIcon,
  FacebookIcon,
  InstagramIcon,
  WhatsAppIcon,
  UsersIcon,
  SearchIcon,
  MenuIcon,
  WarningIcon,
  DocumentIcon
} from "../components/icons";

export default function AIResponsesPage() {
  const [mode, setMode] = useState<"chat" | "knowledge">("chat");
  const [isPanel1Visible, setIsPanel1Visible] = useState(true);
  const [viewMode, setViewMode] = useState<"cards" | "transcript">("cards");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedContentType, setSelectedContentType] = useState("FAQ");
  const [selectedDataFormat, setSelectedDataFormat] = useState("JSON");
  const [isContentTypeOpen, setIsContentTypeOpen] = useState(false);
  const [isDataFormatOpen, setIsDataFormatOpen] = useState(false);

  const filterPanel = mode === "chat" ? (
    <>
      <FilterGroup title="Menu">
        <FilterItem label="All" active count={24} icon={<InboxIcon size={16} />} />
        <FilterItem label="Needs review" count={12} icon={<WarningIcon size={16} />} />
        <FilterItem label="Escalated" count={3} icon={<StarIcon size={16} />} />
        <FilterItem label="Trash" icon={<TrashIcon size={16} />} />
      </FilterGroup>
      <FilterGroup title="Channels">
        <FilterItem label="All Channels" active icon={<UsersIcon size={16} />} />
        <FilterItem label="Facebook" count={8} icon={<FacebookIcon size={16} />} />
        <FilterItem label="Instagram" count={5} icon={<InstagramIcon size={16} />} />
        <FilterItem label="WhatsApp" count={11} icon={<WhatsAppIcon size={16} />} />
      </FilterGroup>
      <div className={styles.knowledgeBtn}>
        <button
          className={styles.manageKBBtn}
          onClick={() => setMode("knowledge")}
          id="manage-ai-knowledge"
        >
          <SparklesIcon size={16} />
          <span>Manage AI Knowledge</span>
        </button>
      </div>
    </>
  ) : null;

  const conversationList = mode === "chat" ? (
    <>
      <div className={styles.convListHeader}>
        <button className={styles.iconBtn} onClick={() => setIsPanel1Visible(prev => !prev)}><MenuIcon size={18} /></button>
        <span className={styles.convListTitle}>All</span>
        <button className={styles.iconBtn}><SearchIcon size={18} /></button>
      </div>
      <ConversationCard name="Ahmed Hassan" snippet="مرحباً، أريد الاستفسار عن القروض..." time="2 min" channel="whatsapp" unread={2} active isAiReview={true} hideSnippet={viewMode === "cards"} />
      <ConversationCard name="Sara Al-Jabouri" snippet="What are the loan requirements?" time="15 min" channel="facebook" isAiReview={true} hideSnippet={viewMode === "cards"} />
      <ConversationCard name="Omar Ibrahim" snippet="Can I apply for a loan online?" time="1h" channel="instagram" isAiReview={true} hideSnippet={viewMode === "cards"} />
      <ConversationCard name="Fatima Noor" snippet="أين أقرب فرع لكم؟" time="2h" channel="whatsapp" unread={1} isAiReview={true} hideSnippet={viewMode === "cards"} />
      <ConversationCard name="Ali Karim" snippet="I need information about microloans" time="3h" channel="facebook" isAiReview={true} hideSnippet={viewMode === "cards"} />
    </>
  ) : (
    <div className={styles.kbManagement}>
        <div className={styles.kbToolbarRow}>
           <div className={styles.kbSearchBox}>
              <SearchIcon size={14}/>
              <input type="text" placeholder="Search datasets..." />
           </div>
           <button className={styles.addDatasetBtn}>
              <PlusIcon size={14} />
              <span>Add Dataset</span>
           </button>
        </div>

        <div className={styles.kbTable}>
           <div className={styles.kbTableHeader}>
              <div className={styles.kbColTitle}>Title</div>
              <div className={styles.kbColType}>Content Type</div>
              <div className={styles.kbColSync}>Last Synced</div>
              <div className={styles.kbColStatus}>Status</div>
           </div>
           <div className={styles.kbTableBody}>
             {[
               { title: "Knowledge Base", type: "FAQ", sync: "24 hours ago", status: true },
               { title: "Clarinic Base", type: "Workflow", sync: "24 hours ago", status: true },
               { title: "Documens.com", type: "Company Profile", sync: "24 hours ago", status: true },
               { title: "Knowledge Base", type: "Other", sync: "24 hours ago", status: true },
               { title: "Chatannlk.com", type: "FAQ", sync: "10 days ago", status: true },
               { title: "Chatage.com", type: "Workflow", sync: "10 days ago", status: true },
               { title: "Kirimort Source", type: "Other", sync: "24 hours ago", status: true },
               { title: "Knowledge.com", type: "FAQ", sync: "10 days ago", status: true },
               { title: "Reimanthon.com", type: "Workflow", sync: "10 days ago", status: true },
               { title: "Charts.AAI", type: "Company Profile", sync: "24 days ago", status: true },
             ].map((item, i) => (
                <div className={styles.kbTableRow} key={i}>
                   <div className={styles.kbColTitle}>{item.title}</div>
                   <div className={styles.kbColType}>
                     <FileIcon size={12}/> {item.type}
                   </div>
                   <div className={styles.kbColSync}>{item.sync}</div>
                   <div className={styles.kbColStatus}>
                     <label className={styles.toggleSwitch}>
                       <input type="checkbox" defaultChecked={item.status} />
                       <span className={styles.toggleSlider}></span>
                     </label>
                   </div>
                </div>
             ))}
           </div>
        </div>
    </div>
  );

  const activeChat = mode === "chat" ? (
    viewMode === "cards" ? (
      <div className={styles.reviewLayout}>
        <div className={styles.ticketHeader}>
          <ChatHeader name="Ahmed Hassan" phone="+964 770 123 4567" />
        </div>
        <div className={styles.reviewCardsScroll}>
          <div className={styles.reviewCard}>
            <div className={styles.reviewCardHeader}>
               <SparklesIcon size={18} />
               <span>AI Summary</span>
            </div>
            <div className={styles.reviewCardBody}>
              <p>Ahmed (customer) inquired about microloan requirements for his small tailoring business. Layla (AI) verified his age, business tenure, and location. The customer meets all primary criteria and agreed to provide a guarantor. The next step is for an agent to formally review and confirm qualification.</p>
            </div>
          </div>

          <div className={styles.reviewCard}>
            <div className={styles.reviewCardHeader}>
               <DocumentIcon size={18} />
               <span>Raw Transcript</span>
            </div>
            <div className={styles.reviewCardBody}>
              <p className={styles.transcriptDesc}>This conversation was handled entirely by Layla and is available for detailed verification if you need more context.</p>
              <button className={styles.secondaryBtn} onClick={() => setViewMode("transcript")}>View full conversation</button>
            </div>
          </div>

          <div className={styles.reviewCard}>
            <div className={styles.reviewCardHeader}>
               <StarIcon size={18} />
               <span>Actions</span>
            </div>
            <div className={styles.reviewCardBody}>
              <p className={styles.transcriptDesc}>When an AI interaction cannot be resolved automatically, escalate it to human support.</p>
              <button className={styles.secondaryBtn}>Escalate to support</button>
            </div>
          </div>
        </div>
      </div>
    ) : (
      <div className={styles.transcriptLayout}>
        <div className={styles.ticketHeader}>
          <ChatHeader name="Ahmed Hassan" phone="+964 770 123 4567">
             <button className={styles.secondaryBtn} onClick={() => setViewMode("cards")}>Back to Review</button>
          </ChatHeader>
        </div>
        <div className={styles.readOnlyNotice}>
          <WarningIcon size={16} /> <span>This conversation was handled by AI. Replies are disabled.</span>
        </div>
        <div className={styles.messageThread}>
          <MessageBubble sender="Ahmed" text="مرحباً، أريد الاستفسار عن القروض المتاحة لأصحاب المشاريع الصغيرة" time="10:24 AM" />
          <MessageBubble sender="Layla (AI)" text="مرحباً أحمد! يسعدني مساعدتك. لدينا عدة برامج تمويلية لأصحاب المشاريع الصغيرة. هل تريد معرفة المزيد عن شروط التأهل للقرض؟" time="10:24 AM" isAgent />
          <MessageBubble sender="Ahmed" text="نعم، ما هي الشروط المطلوبة؟" time="10:25 AM" />
          <MessageBubble sender="Layla (AI)" text="للتأهل للقرض، تحتاج إلى: 1) أن يكون عمرك 21 سنة فأكثر 2) أن يكون مشروعك قائماً منذ سنتين على الأقل 3) وجود كفيل 4) أن تكون ضمن المنطقة الجغرافية المعتمدة. هل تريد التقديم الآن؟" time="10:25 AM" isAgent />
        </div>
      </div>
    )
  ) : (
    <div className={styles.kbEditorContainer}>
       <div className={styles.kbEditorHeader}>
          <div>
            <span className={styles.editorTitle}>Add New Dataset</span>
            <p className={styles.editorSubtitle}>Configure and upload a new knowledge source</p>
          </div>
       </div>
       <div className={styles.kbEditorSplit}>
          <div className={styles.kbTerminal}>
              <div className={styles.terminalContent}>
                <div className={styles.terminalForm}>
                   <div className={styles.terminalField}>
                      <label className={styles.terminalLabel}>Dataset Name</label>
                      <input type="text" className={styles.terminalInput} placeholder="e.g. Customer FAQ v2" />
                   </div>

                    <div className={styles.terminalField}>
                       <label className={styles.terminalLabel}>Content Type</label>
                       <div className={styles.customDropdown}>
                          <button
                            className={styles.dropdownTrigger}
                            onClick={() => setIsContentTypeOpen(!isContentTypeOpen)}
                          >
                             {selectedContentType}
                             <span className={styles.dropdownArrow}>▾</span>
                          </button>
                          {isContentTypeOpen && (
                            <div className={styles.dropdownMenu}>
                               {["FAQ", "Company Profile", "Workflow", "Other"].map((item) => (
                                 <button
                                   key={item}
                                   className={styles.dropdownItem}
                                   onClick={() => {
                                     setSelectedContentType(item);
                                     setIsContentTypeOpen(false);
                                   }}
                                 >
                                   {item}
                                 </button>
                               ))}
                            </div>
                          )}
                       </div>
                    </div>

                    <div className={styles.terminalField}>
                       <label className={styles.terminalLabel}>Upload Data</label>
                       <div className={styles.uploadArea}>
                          <div className={styles.uploadAreaInner}>
                             <div className={styles.uploadIconWrap}>↑</div>
                             <p className={styles.uploadAreaTitle}>Drag & drop files here</p>
                             <p className={styles.uploadAreaDesc}>or <span className={styles.browseLink}>browse files</span></p>
                          </div>
                          <div className={styles.uploadFormats}>
                             <span className={styles.formatHint}>Supported: .json, .txt, .csv</span>
                          </div>
                       </div>
                    </div>

                    <div className={styles.terminalField}>
                       <label className={styles.terminalLabel}>Data Format</label>
                       <div className={styles.customDropdown}>
                          <button
                            className={styles.dropdownTrigger}
                            onClick={() => setIsDataFormatOpen(!isDataFormatOpen)}
                          >
                             {selectedDataFormat}
                             <span className={styles.dropdownArrow}>▾</span>
                          </button>
                          {isDataFormatOpen && (
                            <div className={styles.dropdownMenu}>
                               {["JSON", "Plain Text", "Structured Form"].map((item) => (
                                 <button
                                   key={item}
                                   className={styles.dropdownItem}
                                   onClick={() => {
                                     setSelectedDataFormat(item);
                                     setIsDataFormatOpen(false);
                                   }}
                                 >
                                   {item}
                                 </button>
                               ))}
                            </div>
                          )}
                       </div>
                    </div>

                   <div className={styles.formActions}>
                     <button
                       className={styles.previewToggleBtn}
                       onClick={() => setIsPreviewOpen(prev => !prev)}
                     >
                       {isPreviewOpen ? "Close Preview" : "Preview"}
                     </button>
                     <button className={styles.saveDatasetBtn}>Save Dataset</button>
                   </div>
                </div>
             </div>
          </div>

          {isPreviewOpen && (
            <div className={styles.kbPreview}>
               <div className={styles.previewChatArea}>
                  <div className={styles.previewMsgBot}>
                     Hello, I am Layla. I&apos;m trained on your active knowledge base sources. You can test my responses here.
                  </div>
                  <div className={styles.previewMsgBot}>
                     It will adapt to your operations and provide targeted assistance.
                  </div>
               </div>
               <div className={styles.previewInputBox}>
                   <input type="text" placeholder="Enter a message..." />
                   <button className={styles.previewSendBtn}><SparklesIcon size={14}/></button>
               </div>
            </div>
          )}
       </div>
    </div>
  );

  return (
    <div id="ai-responses-page">
      {mode === "knowledge" && (
        <div className={styles.kbPageHeader}>
          <h1 className={styles.kbPageTitle}>Knowledge Base</h1>
          <button className={styles.kbBackBtn} onClick={() => setMode("chat")}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>←</span>
            <span>Back to Dashboard</span>
          </button>
        </div>
      )}
      <ChatLayout
        panel1={filterPanel}
        panel2={conversationList}
        panel3={activeChat}
        panel1Title={mode === "chat" ? "Inbox" : "Knowledge Base"}
        panel2Title={mode === "chat" ? undefined : "Management"}
        hidePanel1={mode === "knowledge" ? true : !isPanel1Visible}
        layoutVariant={mode === "knowledge" ? "knowledge" : "default"}
      />
    </div>
  );
}
