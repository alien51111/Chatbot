"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import styles from "./AiResponsesPage.module.css";
import ChatLayout, {
  FilterGroup,
  FilterItem,
  ConversationCard,
  ChatHeader,
  MessageBubble,
  type ChatMobilePanel,
} from "@/features/chat/components/ChatLayout";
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
} from "@/components/icons";
import type { AiReviewThread } from "@/features/chat/services/chatThreadContent";
import {
  filterAiInbox,
  getAiInboxFilterCounts,
  inboxChannelToPlatformChannel,
  platformChannelToCardChannel,
  type AiMenuFilter,
  type InboxChannelFilter,
} from "@/features/chat/services/inboxFilters";
import {
  browserFileToKnowledgeFile,
  formatRelativeTime,
  KNOWLEDGE_FREE_TEXT_CHAR_LIMIT,
  type KnowledgeContentType,
  type KnowledgeDataFormat,
  type KnowledgeDataset,
} from "@/features/chat/services/knowledgeBase";
import {
  useKnowledgeDatasetsQuery,
  useCreateKnowledgeDatasetMutation,
  useUpdateKnowledgeDatasetMutation,
  previewKnowledgeReply,
  type UpdateKnowledgeDatasetPayload,
} from "@/features/chat/services/knowledgeBaseApi";
import { customerSupportEscalationHref } from "@/features/chat/services/escalationLinks";
import {
  useConversationsQuery,
  useUpdateConversationMutation,
  useAssignConversationMutation,
} from "@/features/chat/services/conversationsApi";
import { useMessagesQuery } from "@/features/chat/services/messagesApi";
import { mapConversationToPlatform } from "@/features/chat/services/mapConversationToPlatform";
import { buildAiReviewThread } from "@/features/chat/services/mapMessagesToThread";
import { useTeamMembersQuery, type TeamMemberOption } from "@/features/chat/services/teamApi";
import type { PlatformConversation } from "@/features/chat/services/platformConversations";
import type { ApiConversation } from "@/services/socket/types";
import { useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useIsNarrowMobile } from "@/hooks/useIsNarrowMobile";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { getApiErrorMessage } from "@/services/api/client";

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

function mapApiAiConversations(
  rows: ApiConversation[],
  teamMembers: TeamMemberOption[],
  timeZone: string,
): PlatformConversation[] {
  return rows
    .filter((row) => row.source === "ai")
    .map((row) => {
      const member = teamMembers.find((m) => m.id === row.assignedAgentId);
      return mapConversationToPlatform(row, member?.fullName, timeZone);
    });
}

function datasetPayloadFromRecord(dataset: KnowledgeDataset): UpdateKnowledgeDatasetPayload {
  return {
    name: dataset.name,
    contentType: dataset.contentType,
    dataFormat: dataset.dataFormat,
    freeTextContent: dataset.freeTextContent,
    enabled: dataset.enabled,
    files: dataset.files,
  };
}

export default function AIResponsesPage() {
  const { t } = useLanguage();
  const { workspaceTimezone } = useCompanySettings();
  const router = useRouter();
  const isMobile = useIsNarrowMobile();
  const [mode, setMode] = useState<"chat" | "knowledge">("chat");
  const [isPanel1Visible, setIsPanel1Visible] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<ChatMobilePanel>("list");
  const [viewMode, setViewMode] = useState<"cards" | "transcript">("cards");

  const [datasetSearch, setDatasetSearch] = useState("");
  const [selectedKbId, setSelectedKbId] = useState<string | null>(null);
  const [datasetDrafts, setDatasetDrafts] = useState<Record<string, KnowledgeDataset>>({});

  const [saveFlash, setSaveFlash] = useState(false);

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewMessages, setPreviewMessages] = useState<PreviewBubble[]>([]);
  const [previewDraft, setPreviewDraft] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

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

  const [escalateMenuOpen, setEscalateMenuOpen] = useState(false);
  const [escalateFlash, setEscalateFlash] = useState<string | null>(null);
  const escalateTriggerRef = useRef<HTMLButtonElement>(null);
  const escalateMenuPortalRef = useRef<HTMLDivElement>(null);

  const [menuFilter, setMenuFilter] = useState<AiMenuFilter>("all");
  const [channelFilter, setChannelFilter] = useState<InboxChannelFilter>("all");

  const isTrashView = menuFilter === "trash";
  const inboxQuery = useConversationsQuery({ limit: 100, inTrash: false });
  const trashQuery = useConversationsQuery({ limit: 100, inTrash: true }, { enabled: isTrashView });
  const activeListQuery = isTrashView ? trashQuery : inboxQuery;

  const knowledgeQuery = useKnowledgeDatasetsQuery();
  const createDatasetMutation = useCreateKnowledgeDatasetMutation();
  const updateDatasetMutation = useUpdateKnowledgeDatasetMutation();
  const updateConversationMutation = useUpdateConversationMutation();
  const assignMutation = useAssignConversationMutation();
  const teamQuery = useTeamMembersQuery(true);
  const teamMembers = teamQuery.data ?? [];

  const chatPageQuery = usePageQuery(activeListQuery, {
    isEmpty: () => false,
    errorFallback: t("queryBoundary.errorDefault"),
  });
  const knowledgePageQuery = usePageQuery(knowledgeQuery, {
    isEmpty: () => false,
    errorFallback: t("queryBoundary.errorDefault"),
  });
  const activePageQuery = mode === "chat" ? chatPageQuery : knowledgePageQuery;

  const remoteDatasets = knowledgeQuery.data?.datasets ?? [];
  const datasets = useMemo(
    () => remoteDatasets.map((dataset) => datasetDrafts[dataset.id] ?? dataset),
    [remoteDatasets, datasetDrafts],
  );

  const aiConversations = useMemo(
    () => mapApiAiConversations(activeListQuery.data?.conversations ?? [], teamMembers, workspaceTimezone),
    [activeListQuery.data?.conversations, teamMembers, workspaceTimezone],
  );

  const inboxAiConversations = useMemo(
    () => mapApiAiConversations(inboxQuery.data?.conversations ?? [], teamMembers, workspaceTimezone),
    [inboxQuery.data?.conversations, teamMembers, workspaceTimezone],
  );

  const trashAiConversations = useMemo(
    () => mapApiAiConversations(trashQuery.data?.conversations ?? [], teamMembers, workspaceTimezone),
    [trashQuery.data?.conversations, teamMembers, workspaceTimezone],
  );

  useEffect(() => {
    setSelectedKbId((cur) => {
      if (cur && datasets.some((d) => d.id === cur)) return cur;
      return datasets[0]?.id ?? null;
    });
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

  const updateDataset = useCallback(
    (id: string, updater: (d: KnowledgeDataset) => KnowledgeDataset, persist = false) => {
      const base = datasets.find((d) => d.id === id);
      if (!base) return;
      const next = updater({ ...base, updatedAt: new Date().toISOString() });
      setDatasetDrafts((prev) => ({ ...prev, [id]: next }));
      if (persist) {
        void updateDatasetMutation.mutateAsync({
          datasetId: id,
          payload: datasetPayloadFromRecord(next),
        });
      }
    },
    [datasets, updateDatasetMutation],
  );

  useEffect(() => {
    if (!isPreviewOpen) return;
    setPreviewMessages([]);
    setPreviewDraft("");
    setPreviewError(null);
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

  const fc = useMemo(() => {
    const base = getAiInboxFilterCounts(inboxAiConversations);
    return {
      ...base,
      menu: {
        ...base.menu,
        trash: trashAiConversations.length,
      },
    };
  }, [inboxAiConversations, trashAiConversations.length]);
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

  const messagesQuery = useMessagesQuery(mode === "chat" ? selectedId : null, { limit: 200 });

  const selectedApiConversation = useMemo(() => {
    if (!selectedId) return undefined;
    const pools = [
      activeListQuery.data?.conversations,
      inboxQuery.data?.conversations,
      trashQuery.data?.conversations,
    ];
    for (const pool of pools) {
      const match = pool?.find((row) => row.id === selectedId && row.source === "ai");
      if (match) return match;
    }
    return undefined;
  }, [
    selectedId,
    activeListQuery.data?.conversations,
    inboxQuery.data?.conversations,
    trashQuery.data?.conversations,
  ]);

  const thread: AiReviewThread | undefined = useMemo(() => {
    if (!selectedId || !selectedApiConversation) return undefined;
    return buildAiReviewThread(
      selectedApiConversation,
      messagesQuery.data?.messages ?? [],
      workspaceTimezone,
    );
  }, [selectedId, selectedApiConversation, messagesQuery.data?.messages, workspaceTimezone]);

  const afterFilterNav = (goList: boolean) => {
    if (isMobile) setMobilePanel(goList ? "list" : "filters");
  };

  const openThread = (id: string) => {
    setSelectedId(id);
    if (isMobile) setMobilePanel("chat");
  };

  const addDataset = () => {
    void createDatasetMutation
      .mutateAsync({
        name: "Untitled dataset",
        contentType: "FAQ",
        dataFormat: "JSON",
      })
      .then((res) => {
        setSelectedKbId(res.dataset.id);
        setDatasetSearch("");
        setIsPreviewOpen(false);
        if (isMobile) setMobilePanel("chat");
      })
      .catch(() => {});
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
    if (!selectedKb) return;
    void updateDatasetMutation
      .mutateAsync({
        datasetId: selectedKb.id,
        payload: datasetPayloadFromRecord(selectedKb),
      })
      .then(() => {
        setDatasetDrafts((prev) => {
          const next = { ...prev };
          delete next[selectedKb.id];
          return next;
        });
        setSaveFlash(true);
        window.setTimeout(() => setSaveFlash(false), 1800);
      })
      .catch(() => {});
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
    const question = previewDraft.trim();
    if (!question || !selectedKb || previewLoading) return;

    const history = previewMessages.map((msg) => ({
      role: msg.role,
      text: msg.text,
    }));

    setPreviewLoading(true);
    setPreviewError(null);

    void previewKnowledgeReply({
      message: question,
      datasetId: selectedKb.id,
      dataset: datasetPayloadFromRecord(selectedKb),
      history,
    })
      .then((res) => {
        setPreviewMessages((messages) => [
          ...messages,
          { id: `u-${Date.now()}`, role: "user", text: question },
          { id: `a-${Date.now()}`, role: "assistant", text: res.reply },
        ]);
        setPreviewDraft("");
      })
      .catch((error: unknown) => {
        setPreviewError(getApiErrorMessage(error, "Preview failed"));
      })
      .finally(() => {
        setPreviewLoading(false);
      });
  };

  const handleEscalateToAgent = (agent: TeamMemberOption) => {
    if (!selectedId) return;
    setEscalateMenuOpen(false);
    void (async () => {
      try {
        await updateConversationMutation.mutateAsync({
          conversationId: selectedId,
          payload: {
            status: "escalated",
            activityStatus: "escalated",
            isEscalated: true,
            needsAiReview: false,
          },
        });
        await assignMutation.mutateAsync({ conversationId: selectedId, agentId: agent.id });
        setEscalateFlash(agent.fullName);
        window.setTimeout(() => setEscalateFlash(null), 2200);
        router.push(customerSupportEscalationHref(selectedId));
      } catch {
        // Keep UI unchanged on failure.
      }
    })();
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
            const avatarUrl = `https://i.pravatar.cc/150?u=${encodeURIComponent(c.id)}`;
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
                avatarUrl={avatarUrl}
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
                            updateDataset(item.id, (d) => ({ ...d, enabled: e.target.checked }), true);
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
                        onClick={() =>
                          router.push(
                            customerSupportEscalationHref(activeRow.escalatedToSupportId ?? selectedId!),
                          )
                        }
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
                      {teamMembers.map((agent) => (
                        <button
                          type="button"
                          role="option"
                          key={agent.id}
                          className={styles.escalateAgentItem}
                          onClick={() => handleEscalateToAgent(agent)}
                        >
                          <span className={styles.escalateAgentAvatar}>{agent.initials.charAt(0)}</span>
                          <span className={styles.escalateAgentName}>{agent.fullName}</span>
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
            <p className={styles.editorSubtitle}>
              Saved datasets are synced to your workspace and used by the AI on WhatsApp, Facebook, and Instagram.
            </p>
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
                        {selectedKb.freeTextContent.length.toLocaleString()} / {KNOWLEDGE_FREE_TEXT_CHAR_LIMIT.toLocaleString()} characters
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
                        <p className={styles.uploadEmptyHint}>No files yet. Upload knowledge files and save the dataset.</p>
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
                <span className={styles.previewHeaderMeta}>live AI preview</span>
              </div>
              <div className={styles.previewIntro}>
                <strong>{selectedKb.contentType}</strong>
                <span> · {selectedKb.dataFormat}</span>
                {" — "}
                Uses the same AI engine and knowledge base as WhatsApp, Facebook, and Instagram replies.
              </div>
              {previewError ? <p className={styles.previewError}>{previewError}</p> : null}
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
                  placeholder="Ask a question your customers might send…"
                  disabled={previewLoading}
                  onChange={(e) => setPreviewDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      sendPreview();
                    }
                  }}
                  aria-label="Preview question"
                />
                <button
                  type="button"
                  className={styles.previewSendBtn}
                  onClick={sendPreview}
                  disabled={previewLoading || !previewDraft.trim()}
                  aria-label="Send preview question"
                >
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
        panel2={
          <QueryBoundary
            isLoading={activePageQuery.isLoading}
            isError={activePageQuery.isError}
            errorMessage={activePageQuery.errorMessage}
            isEmpty={false}
            skeletonRows={8}
          >
            {conversationList}
          </QueryBoundary>
        }
        panel3={
          <QueryBoundary
            isLoading={activePageQuery.isLoading}
            isError={activePageQuery.isError}
            errorMessage={activePageQuery.errorMessage}
            isEmpty={false}
            skeletonRows={10}
          >
            {activeChat}
          </QueryBoundary>
        }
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
