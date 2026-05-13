"use client";

import React, { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";
import ChatLayout, {
  FilterGroup,
  FilterItem,
  ConversationCard,
  ChatHeader,
  MessageBubble,
  type ChatMobilePanel,
} from "../components/chat/ChatLayout";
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
  DocumentIcon,
} from "../components/icons";
import { AI_THREAD_BY_ID } from "../../lib/chatThreadContent";
import {
  filterAiInbox,
  getAiInboxFilterCounts,
  inboxChannelToPlatformChannel,
  platformChannelToCardChannel,
  type AiMenuFilter,
  type InboxChannelFilter,
} from "../../lib/inboxFilters";

function useIsNarrowMobile() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return narrow;
}

function aiListHeading(menu: AiMenuFilter, channel: InboxChannelFilter): string {
  const m =
    menu === "all" ? "All" : menu === "needsReview" ? "Needs review" : menu === "escalated" ? "Escalated" : "Trash";
  if (channel === "all") return m;
  const label = inboxChannelToPlatformChannel(channel);
  return label ? `${m} · ${label}` : m;
}

export default function AIResponsesPage() {
  const isMobile = useIsNarrowMobile();
  const [mode, setMode] = useState<"chat" | "knowledge">("chat");
  const [isPanel1Visible, setIsPanel1Visible] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<ChatMobilePanel>("list");
  const [viewMode, setViewMode] = useState<"cards" | "transcript">("cards");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedContentType, setSelectedContentType] = useState("FAQ");
  const [selectedDataFormat, setSelectedDataFormat] = useState("JSON");
  const [isContentTypeOpen, setIsContentTypeOpen] = useState(false);
  const [isDataFormatOpen, setIsDataFormatOpen] = useState(false);

  useEffect(() => {
    setMobilePanel("list");
  }, [mode]);

  const [menuFilter, setMenuFilter] = useState<AiMenuFilter>("all");
  const [channelFilter, setChannelFilter] = useState<InboxChannelFilter>("all");

  const fc = useMemo(() => getAiInboxFilterCounts(), []);
  const filtered = useMemo(() => filterAiInbox(menuFilter, channelFilter), [menuFilter, channelFilter]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filtered.some((c) => c.id === selectedId)) {
      setSelectedId(filtered[0]!.id);
    }
  }, [filtered, selectedId]);

  useEffect(() => {
    setViewMode("cards");
  }, [selectedId]);

  const afterFilterNav = (goList: boolean) => {
    if (isMobile) setMobilePanel(goList ? "list" : "filters");
  };

  const openThread = (id: string) => {
    setSelectedId(id);
    if (isMobile) setMobilePanel("chat");
  };

  const filterPanel =
    mode === "chat" ? (
      <>
        <FilterGroup title="Menu">
          <FilterItem
            label="All"
            active={menuFilter === "all"}
            count={fc.menu.all}
            icon={<InboxIcon size={16} />}
            onClick={() => {
              setMenuFilter("all");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label="Needs review"
            active={menuFilter === "needsReview"}
            count={fc.menu.needsReview}
            icon={<WarningIcon size={16} />}
            onClick={() => {
              setMenuFilter("needsReview");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label="Escalated"
            active={menuFilter === "escalated"}
            count={fc.menu.escalated}
            icon={<StarIcon size={16} />}
            onClick={() => {
              setMenuFilter("escalated");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label="Trash"
            active={menuFilter === "trash"}
            count={fc.menu.trash}
            icon={<TrashIcon size={16} />}
            onClick={() => {
              setMenuFilter("trash");
              afterFilterNav(true);
            }}
          />
        </FilterGroup>
        <FilterGroup title="Channels">
          <FilterItem
            label="All Channels"
            active={channelFilter === "all"}
            count={fc.menu.all}
            icon={<UsersIcon size={16} />}
            onClick={() => {
              setChannelFilter("all");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label="Facebook"
            active={channelFilter === "facebook"}
            count={fc.channels.facebook}
            icon={<FacebookIcon size={16} />}
            onClick={() => {
              setChannelFilter("facebook");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label="Instagram"
            active={channelFilter === "instagram"}
            count={fc.channels.instagram}
            icon={<InstagramIcon size={16} />}
            onClick={() => {
              setChannelFilter("instagram");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label="WhatsApp"
            active={channelFilter === "whatsapp"}
            count={fc.channels.whatsapp}
            icon={<WhatsAppIcon size={16} />}
            onClick={() => {
              setChannelFilter("whatsapp");
              afterFilterNav(true);
            }}
          />
        </FilterGroup>
        <div className={styles.knowledgeBtn}>
          <button type="button" className={styles.manageKBBtn} onClick={() => setMode("knowledge")} id="manage-ai-knowledge">
            <SparklesIcon size={16} />
            <span>Manage AI Knowledge</span>
          </button>
        </div>
      </>
    ) : null;

  const conversationList =
    mode === "chat" ? (
      <>
        <div className={styles.convListHeader}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => {
              if (isMobile) setMobilePanel("filters");
              else setIsPanel1Visible((v) => !v);
            }}
            aria-label={isMobile ? "Open filters" : "Toggle inbox sidebar"}
          >
            <MenuIcon size={18} />
          </button>
          <span className={styles.convListTitle}>{aiListHeading(menuFilter, channelFilter)}</span>
          <button type="button" className={styles.iconBtn} aria-label="Search">
            <SearchIcon size={18} />
          </button>
        </div>
        {filtered.length === 0 ? (
          <p style={{ padding: "var(--space-lg)", color: "var(--text-tertiary)", fontSize: "var(--font-size-sm)" }}>
            No conversations match these filters.
          </p>
        ) : (
          filtered.map((c) => {
            const t = AI_THREAD_BY_ID[c.id];
            return (
              <ConversationCard
                key={c.id}
                name={c.name}
                snippet={c.snippet}
                time={c.timeLabel}
                channel={platformChannelToCardChannel(c.channel)}
                unread={c.unread && c.unread > 0 ? c.unread : undefined}
                active={c.id === selectedId}
                isAiReview
                hideSnippet={viewMode === "cards"}
                avatarUrl={t?.avatarUrl}
                onClick={() => openThread(c.id)}
              />
            );
          })
        )}
      </>
    ) : (
      <div className={styles.kbManagement}>
        <div className={styles.kbToolbarRow}>
          <div className={styles.kbSearchBox}>
            <SearchIcon size={14} />
            <input type="text" placeholder="Search datasets..." />
          </div>
          <button type="button" className={styles.addDatasetBtn}>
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
                  <FileIcon size={12} /> {item.type}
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

  const thread = selectedId ? AI_THREAD_BY_ID[selectedId] : undefined;
  const activeRow = filtered.find((c) => c.id === selectedId);

  const activeChat =
    mode === "chat" ? (
      thread && activeRow ? (
        viewMode === "cards" ? (
          <div className={styles.reviewLayout}>
            <div className={styles.ticketHeader}>
              <ChatHeader name={activeRow.name} phone={thread.phone} avatarUrl={thread.avatarUrl} />
            </div>
            <div className={styles.reviewCardsScroll}>
              <div className={styles.reviewCard}>
                <div className={styles.reviewCardHeader}>
                  <SparklesIcon size={18} />
                  <span>AI Summary</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p>{thread.summary}</p>
                </div>
              </div>

              <div className={styles.reviewCard}>
                <div className={styles.reviewCardHeader}>
                  <DocumentIcon size={18} />
                  <span>Raw Transcript</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p className={styles.transcriptDesc}>Open the full AI-handled thread for verification.</p>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setViewMode("transcript")}>
                    View full conversation
                  </button>
                </div>
              </div>

              <div className={styles.reviewCard}>
                <div className={styles.reviewCardHeader}>
                  <StarIcon size={18} />
                  <span>Actions</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p className={styles.transcriptDesc}>When an AI interaction cannot be resolved automatically, escalate it to human support.</p>
                  <button type="button" className={styles.secondaryBtn}>
                    Escalate to support
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.transcriptLayout}>
            <div className={styles.ticketHeader}>
              <ChatHeader name={activeRow.name} phone={thread.phone} avatarUrl={thread.avatarUrl}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setViewMode("cards")}>
                  Back to Review
                </button>
              </ChatHeader>
            </div>
            <div className={styles.readOnlyNotice}>
              <WarningIcon size={16} /> <span>This conversation was handled by AI. Replies are disabled.</span>
            </div>
            <div className={styles.messageThread}>
              {thread.messages.map((m, i) => (
                <MessageBubble key={i} sender={m.sender} text={m.text} time={m.time} isAgent={m.isAgent} avatarUrl={m.avatarUrl} />
              ))}
            </div>
          </div>
        )
      ) : (
        <div style={{ padding: "var(--space-2xl)", color: "var(--text-tertiary)", textAlign: "center" }}>Select a conversation</div>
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
                    <button type="button" className={styles.dropdownTrigger} onClick={() => setIsContentTypeOpen(!isContentTypeOpen)}>
                      {selectedContentType}
                      <span className={styles.dropdownArrow}>▾</span>
                    </button>
                    {isContentTypeOpen ? (
                      <div className={styles.dropdownMenu}>
                        {["FAQ", "Company Profile", "Workflow", "Other"].map((item) => (
                          <button
                            type="button"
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
                    ) : null}
                  </div>
                </div>

                <div className={styles.terminalField}>
                  <label className={styles.terminalLabel}>Upload Data</label>
                  <div className={styles.uploadArea}>
                    <div className={styles.uploadAreaInner}>
                      <div className={styles.uploadIconWrap}>↑</div>
                      <p className={styles.uploadAreaTitle}>Drag & drop files here</p>
                      <p className={styles.uploadAreaDesc}>
                        or <span className={styles.browseLink}>browse files</span>
                      </p>
                    </div>
                    <div className={styles.uploadFormats}>
                      <span className={styles.formatHint}>Supported: .json, .txt, .csv</span>
                    </div>
                  </div>
                </div>

                <div className={styles.terminalField}>
                  <label className={styles.terminalLabel}>Data Format</label>
                  <div className={styles.customDropdown}>
                    <button type="button" className={styles.dropdownTrigger} onClick={() => setIsDataFormatOpen(!isDataFormatOpen)}>
                      {selectedDataFormat}
                      <span className={styles.dropdownArrow}>▾</span>
                    </button>
                    {isDataFormatOpen ? (
                      <div className={styles.dropdownMenu}>
                        {["JSON", "Plain Text", "Structured Form"].map((item) => (
                          <button
                            type="button"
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
                    ) : null}
                  </div>
                </div>

                <div className={styles.formActions}>
                  <button type="button" className={styles.previewToggleBtn} onClick={() => setIsPreviewOpen((prev) => !prev)}>
                    {isPreviewOpen ? "Close Preview" : "Preview"}
                  </button>
                  <button type="button" className={styles.saveDatasetBtn}>
                    Save Dataset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {isPreviewOpen ? (
            <div className={styles.kbPreview}>
              <div className={styles.previewChatArea}>
                <div className={styles.previewMsgBot}>Hello, I am Layla. I&apos;m trained on your active knowledge base sources. You can test my responses here.</div>
                <div className={styles.previewMsgBot}>It will adapt to your operations and provide targeted assistance.</div>
              </div>
              <div className={styles.previewInputBox}>
                <input type="text" placeholder="Enter a message..." />
                <button type="button" className={styles.previewSendBtn}>
                  <SparklesIcon size={14} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );

  return (
    <div id="ai-responses-page">
      {mode === "knowledge" ? (
        <div className={styles.kbPageHeader}>
          <h1 className={styles.kbPageTitle}>Knowledge Base</h1>
          <button type="button" className={styles.kbBackBtn} onClick={() => setMode("chat")}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>←</span>
            <span>Back to Dashboard</span>
          </button>
        </div>
      ) : null}
      <ChatLayout
        panel1={filterPanel}
        panel2={conversationList}
        panel3={activeChat}
        panel1Title={mode === "chat" ? "Inbox" : "Knowledge Base"}
        panel2Title={mode === "chat" ? undefined : "Management"}
        hidePanel1={mode === "knowledge" ? true : !isPanel1Visible && !isMobile}
        layoutVariant={mode === "knowledge" ? "knowledge" : "default"}
        mobilePanel={mobilePanel}
        onMobilePanelChange={setMobilePanel}
      />
    </div>
  );
}
