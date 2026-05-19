"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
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
import {
  KNOWLEDGE_SEED,
  loadKnowledgeDatasets,
  persistKnowledgeDatasets,
  createEmptyDataset,
  browserFileToKnowledgeFile,
  mockAgentReply,
  formatRelativeTime,
  KNOWLEDGE_FREE_TEXT_CHAR_LIMIT,
  type KnowledgeContentType,
  type KnowledgeDataFormat,
  type KnowledgeDataset,
} from "../../lib/knowledgeBase";
import {
  SUPPORT_TEAM_AGENTS,
  customerSupportEscalationHref,
  escalateAiToSupport,
  loadAiConversations,
  subscribeInbox,
  type SupportTeamAgent,
} from "../../lib/inboxStore";
import { AI_REVIEW_CONVERSATIONS, type PlatformConversation } from "../../lib/platformConversations";
import { useLanguage } from "../context/LanguageContext";
import type { TranslationKey } from "../i18n/translations";

const CONTENT_TYPE_OPTIONS: KnowledgeContentType[] = ["FAQ", "Company Profile", "Workflow", "Other"];
const DATA_FORMAT_OPTIONS: KnowledgeDataFormat[] = ["JSON", "Plain Text", "Structured Form", "Free Text"];

const UPLOAD_ACCEPT = ".json,.txt,.csv,text/plain,text/csv,application/json,.text";

type PreviewBubble = { id: string; role: "user" | "assistant"; text: string };

function AnchoredDropdownMenuPortal({
  open,
  anchorRef,
  menuRef,
  children,
}: {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  menuRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}) {
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      return;
    }
    const el = anchorRef.current;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ top: r.bottom + 4, left: r.left, width: r.width });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, anchorRef]);

  if (!open || typeof document === "undefined") return null;

  const pad = 8;
  if (box === null) return null;

  const maxW = window.innerWidth - pad * 2;
  const width = Math.min(box.width, maxW);
  const left = Math.max(pad, Math.min(box.left, window.innerWidth - width - pad));

  return createPortal(
    <div
      ref={menuRef}
      role="listbox"
      className={styles.dropdownMenuPortal}
      style={{
        position: "fixed",
        top: box.top,
        left,
        width,
        zIndex: 10000,
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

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

function aiListHeading(
  menu: AiMenuFilter,
  channel: InboxChannelFilter,
  translate: (key: TranslationKey) => string,
): string {
  const menuKey: Record<AiMenuFilter, TranslationKey> = {
    all: "ai.all",
    needsReview: "ai.needsReview",
    escalated: "support.escalated",
    trash: "support.trash",
  };
  const m = translate(menuKey[menu]);
  if (channel === "all") return m;
  const label = inboxChannelToPlatformChannel(channel);
  return label ? `${m} · ${label}` : m;
}

export default function AIResponsesPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const isMobile = useIsNarrowMobile();
  const [mode, setMode] = useState<"chat" | "knowledge">("chat");
  const [isPanel1Visible, setIsPanel1Visible] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<ChatMobilePanel>("list");
  const [viewMode, setViewMode] = useState<"cards" | "transcript">("cards");

  const [datasets, setDatasets] = useState<KnowledgeDataset[]>(KNOWLEDGE_SEED);
  const [datasetSearch, setDatasetSearch] = useState("");
  const [selectedKbId, setSelectedKbId] = useState<string | null>(KNOWLEDGE_SEED[0]?.id ?? null);

  const [saveFlash, setSaveFlash] = useState(false);

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewMessages, setPreviewMessages] = useState<PreviewBubble[]>([]);
  const [previewDraft, setPreviewDraft] = useState("");

  const [uploadBusy, setUploadBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);

  const [isContentTypeOpen, setIsContentTypeOpen] = useState(false);
  const [isDataFormatOpen, setIsDataFormatOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const contentTypeTriggerRef = useRef<HTMLButtonElement>(null);
  const contentTypeMenuPortalRef = useRef<HTMLDivElement>(null);
  const dataFormatTriggerRef = useRef<HTMLButtonElement>(null);
  const dataFormatMenuPortalRef = useRef<HTMLDivElement>(null);

  const [aiConversations, setAiConversations] = useState<PlatformConversation[]>(() =>
    AI_REVIEW_CONVERSATIONS.map((c) => ({ ...c })),
  );
  const [escalateMenuOpen, setEscalateMenuOpen] = useState(false);
  const [escalateFlash, setEscalateFlash] = useState<string | null>(null);
  const escalateTriggerRef = useRef<HTMLButtonElement>(null);
  const escalateMenuPortalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAiConversations(loadAiConversations());
    return subscribeInbox(() => setAiConversations(loadAiConversations()));
  }, []);

  useEffect(() => {
    const next = loadKnowledgeDatasets();
    setDatasets(next);
    setSelectedKbId((cur) => (cur && next.some((d) => d.id === cur) ? cur : next[0]?.id ?? null));
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => persistKnowledgeDatasets(datasets), 200);
    return () => window.clearTimeout(t);
  }, [datasets]);

  useEffect(() => {
    setMobilePanel("list");
  }, [mode]);

  const selectedKb = useMemo(() => datasets.find((d) => d.id === selectedKbId), [datasets, selectedKbId]);

  const filteredDatasets = useMemo(() => {
    const q = datasetSearch.trim().toLowerCase();
    if (!q) return datasets;
    return datasets.filter((d) => {
      const hay = `${d.name} ${d.contentType} ${d.freeTextContent}`.toLowerCase();
      if (hay.includes(q)) return true;
      return d.files.some((f) => f.name.toLowerCase().includes(q));
    });
  }, [datasets, datasetSearch]);

  const updateDataset = useCallback((id: string, updater: (d: KnowledgeDataset) => KnowledgeDataset) => {
    setDatasets((prev) =>
      prev.map((d) => (d.id === id ? updater({ ...d, updatedAt: new Date().toISOString() }) : d)),
    );
  }, []);

  useEffect(() => {
    if (!isPreviewOpen) return;
    setPreviewMessages([]);
    setPreviewDraft("");
  }, [isPreviewOpen, selectedKbId]);

  useEffect(() => {
    if (!isContentTypeOpen && !isDataFormatOpen && !escalateMenuOpen) return;
    const down = (e: MouseEvent) => {
      const n = e.target as Node | null;
      if (!n) return;
      if (contentTypeTriggerRef.current?.contains(n)) return;
      if (contentTypeMenuPortalRef.current?.contains(n)) return;
      if (dataFormatTriggerRef.current?.contains(n)) return;
      if (dataFormatMenuPortalRef.current?.contains(n)) return;
      if (escalateTriggerRef.current?.contains(n)) return;
      if (escalateMenuPortalRef.current?.contains(n)) return;
      setIsContentTypeOpen(false);
      setIsDataFormatOpen(false);
      setEscalateMenuOpen(false);
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [isContentTypeOpen, isDataFormatOpen, escalateMenuOpen]);

  useEffect(() => {
    if (!isContentTypeOpen && !isDataFormatOpen && !escalateMenuOpen) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsContentTypeOpen(false);
        setIsDataFormatOpen(false);
        setEscalateMenuOpen(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [isContentTypeOpen, isDataFormatOpen, escalateMenuOpen]);

  const [menuFilter, setMenuFilter] = useState<AiMenuFilter>("all");
  const [channelFilter, setChannelFilter] = useState<InboxChannelFilter>("all");

  const fc = useMemo(() => getAiInboxFilterCounts(aiConversations), [aiConversations]);
  const filtered = useMemo(
    () => filterAiInbox(aiConversations, menuFilter, channelFilter),
    [aiConversations, menuFilter, channelFilter],
  );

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

  const addDataset = () => {
    const created = createEmptyDataset();
    setDatasets((prev) => [...prev, created]);
    setSelectedKbId(created.id);
    setDatasetSearch("");
    setIsPreviewOpen(false);
    if (isMobile) setMobilePanel("chat");
  };

  const attachFilesFromList = async (list: FileList | null) => {
    if (!list?.length || !selectedKbId) return;
    setUploadBusy(true);
    try {
      const additions = await Promise.all(Array.from(list).map((raw) => browserFileToKnowledgeFile(raw)));
      updateDataset(selectedKbId, (d) => ({ ...d, files: [...d.files, ...additions] }));
    } finally {
      setUploadBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setDragActive(false);
    void attachFilesFromList(e.dataTransfer.files);
  };

  const flashSaved = () => {
    persistKnowledgeDatasets(datasets);
    setSaveFlash(true);
    window.setTimeout(() => setSaveFlash(false), 1800);
  };

  const openPreviewForDataset = (d: KnowledgeDataset, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setSelectedKbId(d.id);
    setIsPreviewOpen(true);
    if (isMobile) setMobilePanel("chat");
  };

  const selectDatasetRow = (id: string) => {
    setSelectedKbId(id);
    setIsPreviewOpen(false);
    if (isMobile) setMobilePanel("chat");
  };

  const sendPreview = () => {
    const t = previewDraft.trim();
    if (!t || !selectedKb) return;
    const replies = mockAgentReply(t, selectedKb);
    setPreviewMessages((m) => [
      ...m,
      { id: `u-${Date.now()}`, role: "user", text: t },
      { id: `a-${Date.now()}`, role: "assistant", text: replies },
    ]);
    setPreviewDraft("");
  };

  const handleEscalateToAgent = (agentName: SupportTeamAgent) => {
    if (!selectedId) return;
    const result = escalateAiToSupport(selectedId, agentName);
    setEscalateMenuOpen(false);
    if (!result) return;
    setAiConversations(loadAiConversations());
    setEscalateFlash(agentName);
    window.setTimeout(() => setEscalateFlash(null), 2200);
    router.push(customerSupportEscalationHref(result.supportConversationId));
  };

  const filterPanel =
    mode === "chat" ? (
      <>
        <FilterGroup title="Menu">
          <FilterItem
            label={t("ai.all")}
            active={menuFilter === "all"}
            count={fc.menu.all}
            icon={<InboxIcon size={16} />}
            onClick={() => {
              setMenuFilter("all");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label={t("ai.needsReview")}
            active={menuFilter === "needsReview"}
            count={fc.menu.needsReview}
            icon={<WarningIcon size={16} />}
            onClick={() => {
              setMenuFilter("needsReview");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label={t("support.escalated")}
            active={menuFilter === "escalated"}
            count={fc.menu.escalated}
            icon={<StarIcon size={16} />}
            onClick={() => {
              setMenuFilter("escalated");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label={t("support.trash")}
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
            label={t("ai.allChannels")}
            active={channelFilter === "all"}
            count={fc.menu.all}
            icon={<UsersIcon size={16} />}
            onClick={() => {
              setChannelFilter("all");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label={t("channel.facebook")}
            active={channelFilter === "facebook"}
            count={fc.channels.facebook}
            icon={<FacebookIcon size={16} />}
            onClick={() => {
              setChannelFilter("facebook");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label={t("channel.instagram")}
            active={channelFilter === "instagram"}
            count={fc.channels.instagram}
            icon={<InstagramIcon size={16} />}
            onClick={() => {
              setChannelFilter("instagram");
              afterFilterNav(true);
            }}
          />
          <FilterItem
            label={t("channel.whatsapp")}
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
            <span>{t("ai.manageKnowledge")}</span>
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
          <span className={styles.convListTitle}>{aiListHeading(menuFilter, channelFilter, t)}</span>
          <button type="button" className={styles.iconBtn} aria-label={t("ai.search")}>
            <SearchIcon size={18} />
          </button>
        </div>
        {filtered.length === 0 ? (
          <p style={{ padding: "var(--space-lg)", color: "var(--text-tertiary)", fontSize: "var(--font-size-sm)" }}>
            {t("ai.noMatches")}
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
            <input
              type="search"
              value={datasetSearch}
              onChange={(e) => setDatasetSearch(e.target.value)}
              placeholder={t("ai.searchDatasets")}
              aria-label={t("ai.searchDatasetsAria")}
            />
          </div>
          <button type="button" className={styles.addDatasetBtn} onClick={addDataset}>
            <PlusIcon size={14} />
            <span>{t("ai.addDataset")}</span>
          </button>
        </div>

        <div className={styles.kbTableWrap}>
          <div className={styles.kbTable}>
            <div className={styles.kbTableHeader}>
              <div className={styles.kbColTitle}>{t("ai.kbTitle")}</div>
              <div className={styles.kbColType}>{t("ai.kbContentType")}</div>
              <div className={styles.kbColSync}>{t("ai.kbLastSynced")}</div>
              <div className={styles.kbColFiles}>{t("ai.kbFiles")}</div>
              <div className={styles.kbColPreview}>{t("ai.kbPreview")}</div>
              <div className={styles.kbColStatus}>{t("ai.kbActive")}</div>
            </div>
            <div className={styles.kbTableBody}>
              {filteredDatasets.length === 0 ? (
                <p className={styles.kbEmptyTable}>{t("ai.kbEmpty")}</p>
              ) : (
                filteredDatasets.map((item) => (
                  <div
                    role="button"
                    tabIndex={0}
                    className={`${styles.kbTableRow} ${item.id === selectedKbId ? styles.kbTableRowActive : ""}`}
                    key={item.id}
                    onClick={() => selectDatasetRow(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectDatasetRow(item.id);
                      }
                    }}
                  >
                    <div className={styles.kbColTitle}>{item.name}</div>
                    <div className={styles.kbColType}>
                      <FileIcon size={12} /> {item.contentType}
                    </div>
                    <div className={styles.kbColSync}>{formatRelativeTime(item.updatedAt)}</div>
                    <div className={styles.kbColFiles}>{item.files.length}</div>
                    <div className={styles.kbColPreview}>
                      <button
                        type="button"
                        className={styles.previewRowBtn}
                        onClick={(e) => openPreviewForDataset(item, e)}
                      >
                        {t("ai.preview")}
                      </button>
                    </div>
                    <div className={styles.kbColStatus}>
                      <label className={styles.toggleSwitch}>
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) => {
                            e.stopPropagation();
                            updateDataset(item.id, (d) => ({ ...d, enabled: e.target.checked }));
                          }}
                          aria-label={`Active ${item.name}`}
                        />
                        <span className={styles.toggleSlider} />
                      </label>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );

  const thread = selectedId ? AI_THREAD_BY_ID[selectedId] : undefined;
  const activeRow = filtered.find((c) => c.id === selectedId);

  const previewScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = previewScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [previewMessages]);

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
                  <span>{t("ai.aiSummary")}</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p>{thread.summary}</p>
                </div>
              </div>

              <div className={styles.reviewCard}>
                <div className={styles.reviewCardHeader}>
                  <DocumentIcon size={18} />
                  <span>{t("ai.rawTranscript")}</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p className={styles.transcriptDesc}>{t("ai.transcriptDesc")}</p>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setViewMode("transcript")}>
                    {t("ai.viewFullConversation")}
                  </button>
                </div>
              </div>

              <div className={styles.reviewCard}>
                <div className={styles.reviewCardHeader}>
                  <StarIcon size={18} />
                  <span>{t("ai.actions")}</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p className={styles.transcriptDesc}>{t("ai.escalateDesc")}</p>
                  {activeRow.escalated && activeRow.escalatedToSupportId ? (
                    <p className={styles.escalatedNotice}>
                      Escalated to Customer Support.{" "}
                      <button
                        type="button"
                        className={styles.escalatedLinkBtn}
                        onClick={() => router.push(customerSupportEscalationHref(activeRow.escalatedToSupportId!))}
                      >
                        Open in Escalated queue →
                      </button>
                    </p>
                  ) : null}
                  <div className={styles.escalateActionWrap}>
                    <button
                      ref={escalateTriggerRef}
                      type="button"
                      className={styles.secondaryBtn}
                      aria-expanded={escalateMenuOpen}
                      aria-haspopup="listbox"
                      disabled={activeRow.escalated}
                      onClick={() => setEscalateMenuOpen((v) => !v)}
                    >
                      {activeRow.escalated ? "Already escalated" : "Escalate to support"}
                    </button>
                    <AnchoredDropdownMenuPortal open={escalateMenuOpen} anchorRef={escalateTriggerRef} menuRef={escalateMenuPortalRef}>
                      <p className={styles.escalateMenuTitle}>Assign to agent</p>
                      {SUPPORT_TEAM_AGENTS.map((agent) => (
                        <button
                          type="button"
                          role="option"
                          key={agent}
                          className={styles.escalateAgentItem}
                          onClick={() => handleEscalateToAgent(agent)}
                        >
                          <span className={styles.escalateAgentAvatar}>{agent.charAt(0)}</span>
                          <span className={styles.escalateAgentName}>{agent}</span>
                        </button>
                      ))}
                    </AnchoredDropdownMenuPortal>
                  </div>
                  {escalateFlash ? (
                    <p className={styles.escalateFlash}>Opening Customer Support · assigned to {escalateFlash}</p>
                  ) : null}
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
                <MessageBubble
                  key={i}
                  sender={m.sender}
                  text={m.text}
                  time={m.time}
                  isAgent={m.isAgent}
                  agentLabel={m.isAgent ? "AI" : undefined}
                  avatarUrl={m.avatarUrl}
                />
              ))}
            </div>
          </div>
        )
      ) : (
        <div style={{ padding: "var(--space-2xl)", color: "var(--text-tertiary)", textAlign: "center" }}>{t("ai.selectConversation")}</div>
      )
    ) : selectedKb ? (
      <div className={`${styles.kbEditorContainer} ${isPreviewOpen ? styles.kbEditorWithPreview : ""}`}>
        <div className={styles.kbEditorHeader}>
          <div>
            <span className={styles.editorTitle}>Edit Dataset</span>
            <p className={styles.editorSubtitle}>Name, format, uploads, and status save in your browser (mock store; replace with API later).</p>
          </div>
          <div className={styles.editorHeaderAside}>
            {saveFlash ? <span className={styles.saveFlashBadge}>Saved</span> : null}
            <span className={styles.datasetIdHint} title={selectedKb.id}>
              ID · {selectedKb.id.slice(0, 8)}…
            </span>
          </div>
        </div>
        <div className={styles.kbEditorSplit}>
          <div className={styles.kbTerminal}>
            <div className={styles.terminalContent}>
              <div className={styles.terminalForm}>
                <div className={styles.terminalField}>
                  <label className={styles.terminalLabel} htmlFor="kb-dataset-name">
                    Dataset Name
                  </label>
                  <input
                    id="kb-dataset-name"
                    type="text"
                    className={styles.terminalInput}
                    placeholder="e.g. Customer FAQ v2"
                    value={selectedKb.name}
                    onChange={(e) => updateDataset(selectedKb.id, (d) => ({ ...d, name: e.target.value }))}
                  />
                </div>

                <div className={styles.terminalField}>
                  <label className={styles.terminalLabel} id="kb-content-type-label">
                    Content Type
                  </label>
                  <div className={styles.customDropdown}>
                    <button
                      ref={contentTypeTriggerRef}
                      type="button"
                      className={styles.dropdownTrigger}
                      aria-haspopup="listbox"
                      aria-expanded={isContentTypeOpen}
                      aria-labelledby="kb-content-type-label"
                      onClick={() => {
                        setIsDataFormatOpen(false);
                        setIsContentTypeOpen((v) => !v);
                      }}
                    >
                      {selectedKb.contentType}
                      <span className={styles.dropdownArrow}>▾</span>
                    </button>
                    <AnchoredDropdownMenuPortal open={isContentTypeOpen} anchorRef={contentTypeTriggerRef} menuRef={contentTypeMenuPortalRef}>
                      {CONTENT_TYPE_OPTIONS.map((item) => (
                        <button
                          type="button"
                          role="option"
                          key={item}
                          className={styles.dropdownItem}
                          aria-selected={item === selectedKb.contentType}
                          onClick={() => {
                            updateDataset(selectedKb.id, (d) => ({ ...d, contentType: item }));
                            setIsContentTypeOpen(false);
                          }}
                        >
                          {item}
                        </button>
                      ))}
                    </AnchoredDropdownMenuPortal>
                  </div>
                </div>

                <div className={styles.terminalField}>
                  <label className={styles.terminalLabel} id="kb-data-format-label">
                    Data Format
                  </label>
                  <div className={styles.customDropdown}>
                    <button
                      ref={dataFormatTriggerRef}
                      type="button"
                      className={styles.dropdownTrigger}
                      aria-haspopup="listbox"
                      aria-expanded={isDataFormatOpen}
                      aria-labelledby="kb-data-format-label"
                      onClick={() => {
                        setIsContentTypeOpen(false);
                        setIsDataFormatOpen((v) => !v);
                      }}
                    >
                      {selectedKb.dataFormat}
                      <span className={styles.dropdownArrow}>▾</span>
                    </button>
                    <AnchoredDropdownMenuPortal open={isDataFormatOpen} anchorRef={dataFormatTriggerRef} menuRef={dataFormatMenuPortalRef}>
                      {DATA_FORMAT_OPTIONS.map((item) => (
                        <button
                          type="button"
                          role="option"
                          key={item}
                          className={styles.dropdownItem}
                          aria-selected={item === selectedKb.dataFormat}
                          onClick={() => {
                            updateDataset(selectedKb.id, (d) => ({ ...d, dataFormat: item }));
                            setIsDataFormatOpen(false);
                          }}
                        >
                          {item}
                        </button>
                      ))}
                    </AnchoredDropdownMenuPortal>
                  </div>
                </div>

                <div className={styles.terminalField}>
                  {selectedKb.dataFormat === "Free Text" ? (
                    <>
                      <label className={styles.terminalLabel} htmlFor="kb-free-text">
                        Knowledge text
                      </label>
                      <textarea
                        id="kb-free-text"
                        className={styles.knowledgeFreeTextArea}
                        rows={12}
                        placeholder="Paste or type what you want the AI to learn — facts, FAQs, tone guidelines, snippets, bullet lists…"
                        maxLength={KNOWLEDGE_FREE_TEXT_CHAR_LIMIT}
                        value={selectedKb.freeTextContent}
                        onChange={(e) =>
                          updateDataset(selectedKb.id, (d) => ({
                            ...d,
                            freeTextContent: e.target.value.slice(0, KNOWLEDGE_FREE_TEXT_CHAR_LIMIT),
                          }))
                        }
                      />
                      <p className={styles.freeTextFooter}>
                        {selectedKb.freeTextContent.length.toLocaleString()} / {KNOWLEDGE_FREE_TEXT_CHAR_LIMIT.toLocaleString()} characters · saved locally
                      </p>
                    </>
                  ) : (
                    <>
                      <span className={styles.terminalLabel}>Upload Data</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        className={styles.hiddenFileInput}
                        multiple
                        accept={UPLOAD_ACCEPT}
                        onChange={(e) => void attachFilesFromList(e.target.files)}
                      />
                      <div
                        role="presentation"
                        className={`${styles.uploadArea} ${dragActive ? styles.uploadAreaDragging : ""} ${uploadBusy ? styles.uploadAreaBusy : ""}`}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          dragDepth.current += 1;
                          setDragActive(true);
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          dragDepth.current = Math.max(0, dragDepth.current - 1);
                          if (dragDepth.current === 0) setDragActive(false);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                        }}
                        onDrop={onDrop}
                      >
                        <button
                          type="button"
                          className={styles.uploadAreaInner}
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploadBusy}
                        >
                          <div className={styles.uploadIconWrap}>↑</div>
                          <p className={styles.uploadAreaTitle}>{uploadBusy ? "Processing…" : "Drag & drop files here"}</p>
                          <p className={styles.uploadAreaDesc}>
                            or <span className={styles.browseLink}>browse files</span>
                          </p>
                        </button>
                        <div className={styles.uploadFormats}>
                          <span className={styles.formatHint}>Supported: .json, .txt, .csv (text preview up to ~12k chars)</span>
                        </div>
                      </div>

                      {selectedKb.files.length > 0 ? (
                        <ul className={styles.uploadedFilesList}>
                          {selectedKb.files.map((f) => (
                            <li key={f.id} className={styles.uploadedFileRow}>
                              <FileIcon size={14} />
                              <span className={styles.uploadedFileName} title={`${f.name} · ${(f.sizeBytes / 1024).toFixed(1)} KB`}>
                                {f.name}
                              </span>
                              <span className={styles.uploadedFileMeta}>{(f.sizeBytes / 1024).toFixed(1)} KB</span>
                              <button
                                type="button"
                                className={styles.uploadedFileRemove}
                                aria-label={`Remove ${f.name}`}
                                onClick={() =>
                                  updateDataset(selectedKb.id, (d) => ({
                                    ...d,
                                    files: d.files.filter((x) => x.id !== f.id),
                                  }))
                                }
                              >
                                <TrashIcon size={14} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className={styles.uploadEmptyHint}>No files yet. Uploaded files persist in mock storage.</p>
                      )}
                    </>
                  )}
                </div>

                <div className={styles.formActions}>
                  <button
                    type="button"
                    className={styles.previewToggleBtn}
                    onClick={() =>
                      setIsPreviewOpen((prev) => {
                        const next = !prev;
                        if (next && isMobile) setMobilePanel("chat");
                        return next;
                      })
                    }
                  >
                    {isPreviewOpen ? "Close Preview" : "Preview"}
                  </button>
                  <button type="button" className={styles.saveDatasetBtn} onClick={flashSaved}>
                    Save Dataset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {isPreviewOpen ? (
            <div className={styles.kbPreview}>
              <div className={styles.previewHeader}>
                <span className={styles.previewHeaderTitle}>{selectedKb.name}</span>
                <span className={styles.previewHeaderMeta}>mock agent</span>
              </div>
              <div className={styles.previewIntro}>
                <strong>{selectedKb.contentType}</strong>
                <span> · {selectedKb.dataFormat}</span>
                {" — "}
                Mock answers read from this dataset’s stored content ({selectedKb.dataFormat === "Free Text" ? "free text" : "file excerpts"}). Production will use your API after indexing.
              </div>
              <div className={styles.previewChatArea} ref={previewScrollRef}>
                {previewMessages.map((msg) =>
                  msg.role === "assistant" ? (
                    <div key={msg.id} className={styles.previewMsgBot}>
                      {msg.text.split("\n").map((line, i) => (
                        <React.Fragment key={i}>
                          {i > 0 ? <br /> : null}
                          {line}
                        </React.Fragment>
                      ))}
                    </div>
                  ) : (
                    <div key={msg.id} className={styles.previewMsgUser}>
                      {msg.text}
                    </div>
                  ),
                )}
              </div>
              <div className={styles.previewInputBox}>
                <input
                  type="text"
                  value={previewDraft}
                  placeholder="Ask a question about your uploads…"
                  onChange={(e) => setPreviewDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      sendPreview();
                    }
                  }}
                  aria-label="Preview question"
                />
                <button type="button" className={styles.previewSendBtn} onClick={sendPreview} aria-label="Send preview question">
                  <SparklesIcon size={14} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    ) : (
      <div className={styles.kbEditorEmpty}>Select a dataset from the Library, or tap Add Dataset.</div>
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
        panel1Title={mode === "chat" ? t("support.inbox") : t("ai.knowledgeBase")}
        panel2Title={mode === "chat" ? undefined : "Library"}
        hidePanel1={mode === "knowledge" ? true : !isPanel1Visible && !isMobile}
        layoutVariant={mode === "knowledge" ? "knowledge" : "default"}
        mobilePanel={mobilePanel}
        onMobilePanelChange={setMobilePanel}
      />
    </div>
  );
}
