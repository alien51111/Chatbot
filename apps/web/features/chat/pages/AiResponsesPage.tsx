"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./AiResponsesPage.module.css";
import supportStyles from "./CustomerSupportPage.module.css";
import ChatLayout, {
  FilterGroup,
  FilterItem,
  ConversationCard,
  ChatHeader,
  MessageBubble,
  ReplyBox,
  QualificationActions,
  type ChatMobilePanel,
  type SupportConversationMenuAction,
  type ConversationQualificationStatus,
} from "@/features/chat/components/ChatLayout";
import AssignConversationPopover from "@/features/chat/components/AssignConversationPopover";
import PageToast from "@/features/layout/components/PageToast";
import { useHasFeature } from "@/features/auth/hooks/useFeatureAccess";
import { useAuthStore } from "@/features/auth/store/authStore";
import { memberInitials } from "@/lib/roleLabels";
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
  MoreIcon,
} from "@/components/icons";
import type { AiReviewThread, SupportThread } from "@/features/chat/services/chatThreadContent";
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
  useDeleteKnowledgeDatasetMutation,
  useDuplicateKnowledgeDatasetMutation,
  previewKnowledgeReply,
  type UpdateKnowledgeDatasetPayload,
} from "@/features/chat/services/knowledgeBaseApi";
import { customerSupportEscalationHref, customerSupportThreadHref } from "@/features/chat/services/escalationLinks";
import {
  useConversationsQuery,
  useAssignConversationMutation,
  useUnassignConversationMutation,
  useArchiveConversationMutation,
  useReopenConversationMutation,
  useEmptyTrashMutation,
  useEscalateConversationMutation,
} from "@/features/chat/services/conversationsApi";
import { useMessagesQuery, useSendMessageMutation } from "@/features/chat/services/messagesApi";
import { mapConversationToPlatform } from "@/features/chat/services/mapConversationToPlatform";
import { buildAiReviewThread, buildSupportThread } from "@/features/chat/services/mapMessagesToThread";
import { buildTeamByProfileId } from "@/features/chat/services/resolveAgentMessageLabel";
import { useTeamMembersQuery, type TeamMemberOption } from "@/features/chat/services/teamApi";
import type { PlatformConversation } from "@/features/chat/services/platformConversations";
import type { ApiConversation } from "@/services/socket/types";
import { useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useIsNarrowMobile } from "@/hooks/useIsNarrowMobile";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { useTransientMessage } from "@/lib/hooks/useTransientMessage";
import { isMockDataEnabled } from "@/lib/mockData";
import { getApiErrorMessage } from "@/services/api/client";
import { useUpsertQualificationFromConversationMutation, useLeadsQuery } from "@/features/qualifications/services/qualificationsApi";

const CONTENT_TYPE_OPTIONS: KnowledgeContentType[] = ["FAQ", "Company Profile", "Workflow", "Other"];
const DATA_FORMAT_OPTIONS: KnowledgeDataFormat[] = ["JSON", "Plain Text", "Structured Form", "Free Text"];

const UPLOAD_ACCEPT = ".json,.txt,.csv,text/plain,text/csv,application/json,.text";

type PreviewBubble = { id: string; role: "user" | "assistant"; text: string };

type DatasetContextMenuState = {
  datasetId: string;
  x: number;
  y: number;
};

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
  const searchParams = useSearchParams();
  const threadFromUrl = searchParams.get("thread");
  const currentUser = useAuthStore((state) => state.user);
  const isAdminView = currentUser?.role === "admin";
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
  const [listSearchOpen, setListSearchOpen] = useState(false);
  const [listSearchQuery, setListSearchQuery] = useState("");
  const listSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState("");
  const threadSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [emptyTrashModalOpen, setEmptyTrashModalOpen] = useState(false);
  const [datasetContextMenu, setDatasetContextMenu] = useState<DatasetContextMenuState | null>(null);
  const [deleteDatasetModalOpen, setDeleteDatasetModalOpen] = useState(false);
  const [pendingDeleteDatasetId, setPendingDeleteDatasetId] = useState<string | null>(null);
  const datasetContextMenuRef = useRef<HTMLDivElement | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const {
    message: demoSaveMessage,
    show: showDemoSaveMessage,
    clear: clearDemoSaveMessage,
  } = useTransientMessage(4000);
  const [qualFlash, setQualFlash] = useState<string | null>(null);
  const [replyEnabled, setReplyEnabled] = useState(false);
  const canViewQualifications = useHasFeature("viewQualifications");
  const upsertQualificationMutation = useUpsertQualificationFromConversationMutation();
  const leadsQuery = useLeadsQuery({ limit: 200 });

  const [menuFilter, setMenuFilter] = useState<AiMenuFilter>("all");
  const [channelFilter, setChannelFilter] = useState<InboxChannelFilter>("all");

  const isTrashView = menuFilter === "trash";
  const inboxQuery = useConversationsQuery({ limit: 100, inTrash: false });
  const trashQuery = useConversationsQuery({ limit: 100, inTrash: true }, { enabled: isTrashView });
  const activeListQuery = isTrashView ? trashQuery : inboxQuery;

  const knowledgeQuery = useKnowledgeDatasetsQuery();
  const createDatasetMutation = useCreateKnowledgeDatasetMutation();
  const updateDatasetMutation = useUpdateKnowledgeDatasetMutation();
  const deleteDatasetMutation = useDeleteKnowledgeDatasetMutation();
  const duplicateDatasetMutation = useDuplicateKnowledgeDatasetMutation();
  const assignMutation = useAssignConversationMutation();
  const unassignMutation = useUnassignConversationMutation();
  const archiveConversationMutation = useArchiveConversationMutation();
  const reopenConversationMutation = useReopenConversationMutation();
  const emptyTrashMutation = useEmptyTrashMutation();
  const escalateMutation = useEscalateConversationMutation();
  const sendMessageMutation = useSendMessageMutation();
  const teamQuery = useTeamMembersQuery(true);
  const teamMembers = teamQuery.data ?? [];
  const supportAgents = useMemo(
    () =>
      teamMembers.filter((member) =>
        ["support_agent", "support", "agent", "customer_support"].includes(member.role),
      ),
    [teamMembers],
  );
  const teamByProfileId = useMemo(
    () => buildTeamByProfileId(teamMembers, currentUser),
    [teamMembers, currentUser],
  );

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
    if (!listSearchOpen) return;
    listSearchInputRef.current?.focus();
  }, [listSearchOpen]);

  useEffect(() => {
    if (!threadSearchOpen) return;
    threadSearchInputRef.current?.focus();
  }, [threadSearchOpen]);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const onDoc = () => setHeaderMenuOpen(false);
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [headerMenuOpen]);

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

  useEffect(() => {
    if (!datasetContextMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDatasetContextMenu(null);
    };
    const onPointer = (e: Event) => {
      if (datasetContextMenuRef.current?.contains(e.target as Node)) return;
      setDatasetContextMenu(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("scroll", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("scroll", onPointer, true);
    };
  }, [datasetContextMenu]);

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
  const filteredWithSearch = useMemo(() => {
    const q = listSearchQuery.trim().toLowerCase();
    if (!q) return filtered;
    return filtered.filter((c) => c.name.toLowerCase().includes(q) || c.snippet.toLowerCase().includes(q));
  }, [filtered, listSearchQuery]);

  const [selectedId, setSelectedId] = useState<string | null>(threadFromUrl);
  useEffect(() => {
    if (filteredWithSearch.length === 0) {
      setSelectedId(null);
      return;
    }
    if (threadFromUrl && filteredWithSearch.some((c) => c.id === threadFromUrl)) {
      setSelectedId((cur) => (cur === threadFromUrl ? cur : threadFromUrl));
      if (isMobile) setMobilePanel("chat");
      return;
    }
    if (!selectedId || !filteredWithSearch.some((c) => c.id === selectedId)) {
      setSelectedId(filteredWithSearch[0]!.id);
    }
  }, [filteredWithSearch, selectedId, threadFromUrl, isMobile]);

  useEffect(() => {
    setViewMode("cards");
    setThreadSearchOpen(false);
    setThreadSearchQuery("");
    setReplyEnabled(false);
  }, [selectedId]);

  const messagesQuery = useMessagesQuery(mode === "chat" ? selectedId : null, { limit: 100 });
  const messagesPageQuery = usePageQuery(messagesQuery, {
    isEmpty: () => false,
    errorFallback: t("queryBoundary.errorDefault"),
  });

  const selectedApiConversation = useMemo(() => {
    if (!selectedId) return undefined;
    const pools = [
      activeListQuery.data?.conversations,
      inboxQuery.data?.conversations,
      trashQuery.data?.conversations,
    ];
    for (const pool of pools) {
      const match = pool?.find((row) => row.id === selectedId);
      if (match) return match;
    }
    return undefined;
  }, [
    selectedId,
    activeListQuery.data?.conversations,
    inboxQuery.data?.conversations,
    trashQuery.data?.conversations,
  ]);

  const markQualification = useCallback(
    (qualificationStatus: "qualified" | "not_qualified") => {
      if (!selectedId || !selectedApiConversation) return;
      upsertQualificationMutation.mutate(
        {
          conversationId: selectedId,
          payload: {
            qualificationStatus,
            fullName: selectedApiConversation.customerName,
            phone: selectedApiConversation.customerRef,
            channel: selectedApiConversation.channel,
          },
        },
        {
          onSuccess: () => {
            setQualFlash(
              qualificationStatus === "qualified" ? t("qual.markedQualified") : t("qual.markedNotQualified"),
            );
            window.setTimeout(() => setQualFlash(null), 2200);
          },
          onError: (error) => {
            setPageError(getApiErrorMessage(error, t("qual.markFailed")));
          },
        },
      );
    },
    [selectedId, selectedApiConversation, upsertQualificationMutation, t],
  );

  const currentQualificationStatus = useMemo((): ConversationQualificationStatus => {
    if (!selectedId || !canViewQualifications) return null;
    const lead = leadsQuery.data?.leads.find((row) => row.conversationId === selectedId);
    if (lead?.qualificationStatus === "qualified") return "qualified";
    if (lead?.qualificationStatus === "not_qualified") return "not_qualified";
    return null;
  }, [selectedId, canViewQualifications, leadsQuery.data?.leads]);

  const qualificationActionProps = {
    show: canViewQualifications,
    busy: upsertQualificationMutation.isPending,
    currentStatus: currentQualificationStatus,
    variant: "toolbar" as const,
    onMarkQualified: () => markQualification("qualified"),
    onMarkNotQualified: () => markQualification("not_qualified"),
  };

  const isEscalatedToSupport =
    Boolean(selectedApiConversation?.source === "support" || selectedApiConversation?.isEscalated);

  const thread: AiReviewThread | SupportThread | undefined = useMemo(() => {
    if (!selectedId || !selectedApiConversation) return undefined;
    const messages = messagesQuery.data?.messages ?? [];
    if (isEscalatedToSupport || replyEnabled) {
      return buildSupportThread(selectedApiConversation, messages, workspaceTimezone, {
        teamByProfileId,
        notAssignedLabel: t("support.agentNotAssigned"),
        aiAgentLabel: t("support.aiAgentLabel"),
      });
    }
    return buildAiReviewThread(selectedApiConversation, messages, workspaceTimezone, t("support.aiAgentLabel"));
  }, [
    selectedId,
    selectedApiConversation,
    messagesQuery.data?.messages,
    workspaceTimezone,
    isEscalatedToSupport,
    replyEnabled,
    teamByProfileId,
    t,
  ]);

  const visibleThreadMessages = useMemo(() => {
    if (!thread) return [];
    const q = threadSearchQuery.trim().toLowerCase();
    if (!q) return thread.messages;
    return thread.messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [thread, threadSearchQuery]);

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
        if (isMockDataEnabled()) {
          showDemoSaveMessage(t("mock.demoModeBlocked"));
          return;
        }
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

  const toggleDatasetEnabled = useCallback(
    (datasetId: string, nextEnabled: boolean) => {
      if (isMockDataEnabled()) {
        showDemoSaveMessage(t("mock.demoModeBlocked"));
        return;
      }
      updateDataset(datasetId, (d) => ({ ...d, enabled: nextEnabled }), true);
    },
    [showDemoSaveMessage, t, updateDataset],
  );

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

  const openDatasetContextMenu = (e: React.MouseEvent, datasetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDatasetContextMenu({ datasetId, x: e.clientX, y: e.clientY });
  };

  const openDatasetContextMenuFromButton = (e: React.MouseEvent<HTMLButtonElement>, datasetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setDatasetContextMenu({ datasetId, x: rect.left, y: rect.bottom + 4 });
  };

  const contextMenuDataset = useMemo(() => {
    if (!datasetContextMenu) return undefined;
    return datasets.find((d) => d.id === datasetContextMenu.datasetId);
  }, [datasetContextMenu, datasets]);

  const pendingDeleteDataset = useMemo(() => {
    if (!pendingDeleteDatasetId) return undefined;
    return datasets.find((d) => d.id === pendingDeleteDatasetId);
  }, [pendingDeleteDatasetId, datasets]);

  const handleDuplicateDataset = () => {
    if (!contextMenuDataset) return;
    const datasetId = contextMenuDataset.id;
    setDatasetContextMenu(null);
    void duplicateDatasetMutation
      .mutateAsync(datasetId)
      .then((res) => {
        setSelectedKbId(res.dataset.id);
        setIsPreviewOpen(false);
        if (isMobile) setMobilePanel("chat");
      })
      .catch((error: unknown) => {
        setPageError(getApiErrorMessage(error, t("ai.error.duplicateDatasetFailed")));
      });
  };

  const requestDeleteDataset = () => {
    if (!contextMenuDataset) return;
    setPendingDeleteDatasetId(contextMenuDataset.id);
    setDatasetContextMenu(null);
    setDeleteDatasetModalOpen(true);
  };

  const confirmDeleteDataset = useCallback(async () => {
    if (!pendingDeleteDatasetId) return;
    const deletedId = pendingDeleteDatasetId;
    try {
      await deleteDatasetMutation.mutateAsync(deletedId);
      setDatasetDrafts((prev) => {
        const next = { ...prev };
        delete next[deletedId];
        return next;
      });
      if (selectedKbId === deletedId) {
        const remaining = datasets.filter((d) => d.id !== deletedId);
        setSelectedKbId(remaining[0]?.id ?? null);
        setIsPreviewOpen(false);
      }
      setDeleteDatasetModalOpen(false);
      setPendingDeleteDatasetId(null);
    } catch (error) {
      setPageError(getApiErrorMessage(error, t("ai.error.deleteDatasetFailed")));
    }
  }, [pendingDeleteDatasetId, deleteDatasetMutation, selectedKbId, datasets, t]);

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

  const handleAiContext = useCallback(
    (convId: string, action: SupportConversationMenuAction) => {
      switch (action.type) {
        case "moveToTrash": {
          void archiveConversationMutation
            .mutateAsync(convId)
            .catch((error) => {
              setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
            });
          setMenuFilter("trash");
          setChannelFilter("all");
          setSelectedId(convId);
          if (isMobile) setMobilePanel("chat");
          break;
        }
        case "restoreFromTrash": {
          void reopenConversationMutation
            .mutateAsync(convId)
            .catch((error) => {
              setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
            });
          setMenuFilter("all");
          setChannelFilter("all");
          setSelectedId(convId);
          if (isMobile) setMobilePanel("chat");
          break;
        }
        default:
          break;
      }
    },
    [archiveConversationMutation, reopenConversationMutation, isMobile, t],
  );

  const confirmEmptyTrash = useCallback(async () => {
    try {
      await emptyTrashMutation.mutateAsync();
      setSelectedId(null);
      setEmptyTrashModalOpen(false);
    } catch (error) {
      setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
    }
  }, [emptyTrashMutation, t]);

  const resolveAssignee = useCallback(
    (conversation: PlatformConversation) => {
      if (!conversation.handlerAgent && !conversation.assignedAgentId) return null;
      const member = teamMembers.find((m) => m.id === conversation.assignedAgentId);
      const name = conversation.handlerAgent ?? member?.fullName ?? t("support.assignedTo");
      return {
        id: conversation.assignedAgentId,
        name,
        initials: member?.initials ?? memberInitials(name),
      };
    },
    [teamMembers, t],
  );

  const flashEscalation = useCallback(
    (label: string) => {
      setEscalateFlash(label);
      window.setTimeout(() => setEscalateFlash(null), 2200);
    },
    [],
  );

  // Escalate (or reassign, if already escalated) to a specific support agent.
  const handleEscalateToAgent = (agent: TeamMemberOption) => {
    if (!selectedId) return;
    setEscalateMenuOpen(false);
    void (async () => {
      try {
        if (isEscalatedToSupport) {
          await assignMutation.mutateAsync({ conversationId: selectedId, agentId: agent.id });
        } else {
          await escalateMutation.mutateAsync({ conversationId: selectedId, agentId: agent.id });
          setMenuFilter("escalated");
        }
        flashEscalation(agent.fullName);
      } catch (error) {
        setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
      }
    })();
  };

  // Admin answers directly: open the reply box. Sending the first reply flips the
  // conversation to Customer Support (handled server-side), so no escalation step.
  const handleReplyMyself = () => {
    if (!selectedId) return;
    setReplyEnabled(true);
    setViewMode("transcript");
    if (isMobile) setMobilePanel("chat");
  };

  const handleUnassignEscalation = () => {
    if (!selectedId) return;
    setEscalateMenuOpen(false);
    void unassignMutation.mutateAsync(selectedId).catch((error) => {
      setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
    });
  };

  const sendReply = useCallback(
    async (
      threadId: string,
      payload: {
        text: string;
        attachments: { kind: "image" | "file"; url: string; name: string }[];
        internalOnly?: boolean;
      },
    ) => {
      const wasAiConversation = selectedApiConversation?.source === "ai";
      const isCustomerFacing = !payload.internalOnly;
      const hasOutboundContent = Boolean(payload.text.trim() || payload.attachments.length > 0);

      try {
        if (payload.text.trim()) {
          await sendMessageMutation.mutateAsync({
            conversationId: threadId,
            text: payload.text.trim(),
            internalOnly: payload.internalOnly,
          });
        }
        for (const att of payload.attachments) {
          await sendMessageMutation.mutateAsync({
            conversationId: threadId,
            contentType: att.kind === "image" ? "image" : "document",
            mediaUrl: att.url,
            text: att.name,
            internalOnly: payload.internalOnly,
          });
        }

        if (wasAiConversation && isCustomerFacing && hasOutboundContent) {
          router.push(customerSupportThreadHref(threadId));
        }
      } catch (error) {
        setPageError(getApiErrorMessage(error, t("support.error.sendFailed")));
      }
    },
    [sendMessageMutation, selectedApiConversation?.source, router, t],
  );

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
        <div className={`${styles.convListHeader} ${listSearchOpen ? styles.convListHeaderSearchOpen : ""}`}>
          {!listSearchOpen ? (
            <>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  if (isMobile) setMobilePanel("filters");
                  else setIsPanel1Visible((v) => !v);
                }}
                aria-label={isMobile ? t("support.openFilters") : t("support.toggleSidebar")}
              >
                <MenuIcon size={18} />
              </button>
              <span className={styles.convListTitle}>{aiListHeading(menuFilter, channelFilter, t)}</span>
            </>
          ) : (
            <input
              ref={listSearchInputRef}
              type="search"
              className={styles.convListInlineSearch}
              placeholder={t("support.searchPlaceholder")}
              value={listSearchQuery}
              onChange={(e) => setListSearchQuery(e.target.value)}
              aria-label={t("support.filterListAria")}
            />
          )}
          <button
            type="button"
            className={`${styles.iconBtn} ${listSearchOpen ? styles.iconBtnActive : ""}`}
            aria-label={listSearchOpen ? t("support.closeSearch") : t("support.searchConversations")}
            aria-expanded={listSearchOpen}
            onClick={() => {
              setListSearchOpen((open) => {
                if (open) setListSearchQuery("");
                return !open;
              });
            }}
          >
            <SearchIcon size={18} />
          </button>
        </div>
        {isAdminView && menuFilter === "trash" ? (
          <div className={styles.trashToolbar}>
            <button
              type="button"
              className={styles.emptyTrashIconBtn}
              onClick={() => setEmptyTrashModalOpen(true)}
              disabled={emptyTrashMutation.isPending}
              aria-label={t("support.emptyTrash")}
              data-hover-tip={t("support.emptyTrash")}
            >
              <TrashIcon size={20} />
            </button>
          </div>
        ) : null}
        {filteredWithSearch.length === 0 ? (
          <p style={{ padding: "var(--space-lg)", color: "var(--text-tertiary)", fontSize: "var(--font-size-sm)" }}>
            {t("ai.noMatches")}
          </p>
        ) : (
          filteredWithSearch.map((c) => {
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
                inTrash={Boolean(c.inTrash)}
                onClick={() => openThread(c.id)}
                onSupportContextAction={(action) => handleAiContext(c.id, action)}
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
                    onContextMenu={(e) => openDatasetContextMenu(e, item.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectDatasetRow(item.id);
                      }
                    }}
                  >
                    <div className={styles.kbColTitle}>
                      <span>{item.name}</span>
                      <button
                        type="button"
                        className={styles.kbRowOverflowBtn}
                        aria-label={t("chat.moreActions")}
                        onClick={(e) => openDatasetContextMenuFromButton(e, item.id)}
                      >
                        <MoreIcon size={16} />
                      </button>
                    </div>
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
                          checked={
                            isMockDataEnabled()
                              ? (remoteDatasets.find((d) => d.id === item.id)?.enabled ?? item.enabled)
                              : item.enabled
                          }
                          onChange={(e) => {
                            e.stopPropagation();
                            toggleDatasetEnabled(item.id, e.target.checked);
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

  const activeRow = useMemo(() => {
    if (!selectedId) return undefined;
    const fromList =
      filteredWithSearch.find((c) => c.id === selectedId) ??
      filtered.find((c) => c.id === selectedId) ??
      aiConversations.find((c) => c.id === selectedId);
    if (fromList) return fromList;
    if (!selectedApiConversation) return undefined;
    const member = teamMembers.find((m) => m.id === selectedApiConversation.assignedAgentId);
    return mapConversationToPlatform(selectedApiConversation, member?.fullName, workspaceTimezone);
  }, [
    selectedId,
    filteredWithSearch,
    filtered,
    aiConversations,
    selectedApiConversation,
    teamMembers,
    workspaceTimezone,
  ]);
  const selectedInTrash = Boolean(activeRow?.inTrash ?? selectedApiConversation?.inTrash);
  const activeAssignee = activeRow ? resolveAssignee(activeRow) : null;
  const headerAssigneeLine = activeAssignee
    ? `${t("support.assignedTo")} · ${activeAssignee.name}`
    : isEscalatedToSupport
      ? t("support.unassigned")
      : undefined;
  const canReplyInThread = replyEnabled && !selectedInTrash;
  const assignedAgentId = selectedApiConversation?.assignedAgentId ?? activeRow?.assignedAgentId;

  const renderActionButtonRow = () => (
    <div className={styles.escalateActionsRow}>
      <button
        ref={escalateTriggerRef}
        type="button"
        className={styles.primaryBtn}
        aria-expanded={escalateMenuOpen}
        aria-haspopup="listbox"
        onClick={() => setEscalateMenuOpen((v) => !v)}
        disabled={escalateMutation.isPending || assignMutation.isPending}
      >
        {isEscalatedToSupport && assignedAgentId
          ? t("support.reassign")
          : t("ai.escalateToSupport")}
      </button>
      {!replyEnabled ? (
        <button type="button" className={styles.secondaryBtn} onClick={handleReplyMyself}>
          {t("ai.replyMyself")}
        </button>
      ) : null}
      <QualificationActions {...qualificationActionProps} />
    </div>
  );

  const renderEscalateActions = () => (
    <>
      {isEscalatedToSupport ? (
        <p className={styles.escalatedNotice}>
          {t("ai.escalatedNotice")}{" "}
          <button
            type="button"
            className={styles.escalatedLinkBtn}
            onClick={() => router.push(customerSupportEscalationHref(selectedId!))}
          >
            {t("ai.openEscalatedQueue")}
          </button>
        </p>
      ) : null}
      {renderActionButtonRow()}
      <AssignConversationPopover
        open={escalateMenuOpen}
        anchorRef={escalateTriggerRef}
        placement="bottom-start"
        members={supportAgents}
        assignedMemberId={assignedAgentId}
        searchPlaceholder={t("support.searchTeamMembers")}
        unassignLabel={t("support.unassign")}
        onClose={() => setEscalateMenuOpen(false)}
        onSelect={handleEscalateToAgent}
        onUnassign={handleUnassignEscalation}
      />
      {escalateFlash ? (
        <p className={styles.escalateFlash}>
          {t("ai.openingSupport", { agent: escalateFlash })}
        </p>
      ) : null}
      {qualFlash ? <p className={styles.escalateFlash}>{qualFlash}</p> : null}
    </>
  );

  const renderMessageThread = (
    threadClassName: string | undefined,
    loadingClassName: string | undefined,
  ) => (
    <div className={threadClassName}>
      {messagesPageQuery.isLoading ? (
        <p className={loadingClassName}>{t("support.loadingInbox")}</p>
      ) : messagesPageQuery.isError ? (
        <p className={loadingClassName}>{messagesPageQuery.errorMessage}</p>
      ) : visibleThreadMessages.length === 0 ? (
        <p className={loadingClassName}>{t("ai.noMessages")}</p>
      ) : (
        visibleThreadMessages.map((m, i) => (
          <MessageBubble
            key={i}
            sender={m.sender}
            text={m.text}
            time={m.time}
            isAgent={m.isAgent}
            agentLabel={"agentLabel" in m ? m.agentLabel : undefined}
            avatarUrl={m.avatarUrl}
            attachmentUrl={"attachmentUrl" in m ? m.attachmentUrl : undefined}
            attachmentKind={"attachmentKind" in m ? m.attachmentKind : undefined}
            attachmentName={"attachmentName" in m ? m.attachmentName : undefined}
            internalOnly={"internalOnly" in m ? m.internalOnly : undefined}
            enableMessageContextMenu
          />
        ))
      )}
    </div>
  );

  const renderTranscriptHeaderMenu = (variant: "support" | "ai") => {
    const s = variant === "support" ? supportStyles : styles;
    return (
      <div className={s.headerMenuWrapper} onMouseDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={s.iconBtn}
          onClick={(e) => {
            e.stopPropagation();
            setHeaderMenuOpen((v) => !v);
          }}
          aria-expanded={headerMenuOpen}
        >
          <MoreIcon size={20} />
        </button>
        {headerMenuOpen ? (
          <div className={s.headerMenu} role="menu">
            {selectedInTrash ? (
              <button
                type="button"
                className={s.headerMenuItem}
                role="menuitem"
                onClick={() => {
                  if (selectedId) handleAiContext(selectedId, { type: "restoreFromTrash" });
                  setHeaderMenuOpen(false);
                }}
              >
                {t("support.restoreFromTrash")}
              </button>
            ) : (
              <button
                type="button"
                className={`${s.headerMenuItem} ${s.headerMenuItemDanger}`}
                role="menuitem"
                onClick={() => {
                  if (selectedId) handleAiContext(selectedId, { type: "moveToTrash" });
                  setHeaderMenuOpen(false);
                }}
              >
                {t("support.moveToTrash")}
              </button>
            )}
          </div>
        ) : null}
      </div>
    );
  };

  const renderTranscriptPanel = (showBackButton: boolean) => {
    if (canReplyInThread) {
      const ticketId = "ticketId" in thread! ? thread!.ticketId : undefined;

      return (
        <div className={styles.transcriptPanel}>
          <div className={supportStyles.ticketHeader}>
            <ChatHeader
              name={activeRow!.name}
              phone={
                selectedApiConversation?.customerRef?.trim() ||
                (thread!.phone !== "—" ? thread!.phone : undefined)
              }
              phoneLabel={activeRow!.channel === "WhatsApp" ? t("channel.whatsapp") : undefined}
              assigneeLine={headerAssigneeLine}
              avatarUrl={thread!.avatarUrl}
              ticketId={ticketId}
              onBack={isMobile ? () => setMobilePanel("list") : undefined}
            >
              <button
                type="button"
                className={`${supportStyles.iconBtn} ${threadSearchOpen ? supportStyles.iconBtnActive : ""}`}
                aria-label={threadSearchOpen ? t("support.closeSearch") : t("support.searchInThread")}
                aria-expanded={threadSearchOpen}
                onClick={() => {
                  setThreadSearchOpen((open) => {
                    if (open) setThreadSearchQuery("");
                    return !open;
                  });
                }}
              >
                <SearchIcon size={20} />
              </button>
              {renderTranscriptHeaderMenu("support")}
            </ChatHeader>
          </div>

          {threadSearchOpen ? (
            <div className={supportStyles.threadSearchRow}>
              <input
                ref={threadSearchInputRef}
                type="search"
                className={supportStyles.threadSearchInput}
                placeholder={t("support.searchMessagesPlaceholder")}
                value={threadSearchQuery}
                onChange={(e) => setThreadSearchQuery(e.target.value)}
                aria-label={t("support.searchInThread")}
              />
            </div>
          ) : null}

          {qualFlash ? <p className={supportStyles.qualFlash}>{qualFlash}</p> : null}

          {renderMessageThread(supportStyles.messageThread, styles.messagesLoading)}

          <ReplyBox
            onSend={(payload) => selectedId && sendReply(selectedId, payload)}
            disabled={!selectedId}
            showAdminInternalToggle={isAdminView}
            showAdminHoverHints={isAdminView}
            showQualificationActions={canViewQualifications}
            qualificationCurrentStatus={currentQualificationStatus}
            onMarkQualified={() => markQualification("qualified")}
            onMarkNotQualified={() => markQualification("not_qualified")}
            qualificationBusy={upsertQualificationMutation.isPending}
          />
        </div>
      );
    }

    return (
      <div className={styles.transcriptPanel}>
        <div className={styles.ticketHeader}>
          <ChatHeader
            name={activeRow!.name}
            phone={selectedApiConversation?.customerRef?.trim() || (thread!.phone !== "—" ? thread!.phone : undefined)}
            assigneeLine={headerAssigneeLine}
            avatarUrl={thread!.avatarUrl}
            onBack={isMobile ? () => setMobilePanel("list") : undefined}
          >
            {showBackButton ? (
              <button type="button" className={styles.secondaryBtn} onClick={() => setViewMode("cards")}>
                {t("ai.backToReview")}
              </button>
            ) : null}
            <button
              type="button"
              className={`${styles.iconBtn} ${threadSearchOpen ? styles.iconBtnActive : ""}`}
              aria-label={threadSearchOpen ? t("support.closeSearch") : t("support.searchInThread")}
              aria-expanded={threadSearchOpen}
              onClick={() => {
                setThreadSearchOpen((open) => {
                  if (open) setThreadSearchQuery("");
                  return !open;
                });
              }}
            >
              <SearchIcon size={20} />
            </button>
            {renderTranscriptHeaderMenu("ai")}
          </ChatHeader>
        </div>

        {threadSearchOpen ? (
          <div className={styles.threadSearchRow}>
            <input
              ref={threadSearchInputRef}
              type="search"
              className={styles.threadSearchInput}
              placeholder={t("support.searchMessagesPlaceholder")}
              value={threadSearchQuery}
              onChange={(e) => setThreadSearchQuery(e.target.value)}
              aria-label={t("support.searchInThread")}
            />
          </div>
        ) : null}

        {!selectedInTrash ? (
          <div className={styles.readOnlyNotice}>
            <WarningIcon size={16} /> <span>{t("ai.readOnlyNotice")}</span>
          </div>
        ) : null}

        {renderMessageThread(styles.messageThread, styles.messagesLoading)}

        <div className={styles.transcriptActionsFooter}>
          {renderActionButtonRow()}
          <AssignConversationPopover
            open={escalateMenuOpen}
            anchorRef={escalateTriggerRef}
            placement="bottom-start"
            members={supportAgents}
            assignedMemberId={assignedAgentId}
            searchPlaceholder={t("support.searchTeamMembers")}
            unassignLabel={t("support.unassign")}
            onClose={() => setEscalateMenuOpen(false)}
            onSelect={handleEscalateToAgent}
            onUnassign={handleUnassignEscalation}
          />
          {qualFlash ? <p className={styles.escalateFlash}>{qualFlash}</p> : null}
        </div>
      </div>
    );
  };

  const previewScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = previewScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [previewMessages]);

  const kbPreviewChatContent = (
    <>
      {previewError ? <p className={styles.previewError}>{previewError}</p> : null}
      <div className={styles.previewContent}>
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
    </>
  );

  const activeChat =
    mode === "chat" ? (
      thread && activeRow ? (
        viewMode === "cards" ? (
          <div className={styles.reviewLayout}>
            <div className={styles.ticketHeader}>
              <ChatHeader
                name={activeRow.name}
                phone={thread.phone}
                avatarUrl={thread.avatarUrl}
                assigneeLine={headerAssigneeLine}
                onBack={isMobile ? () => setMobilePanel("list") : undefined}
              />
            </div>
            <div className={styles.reviewCardsScroll}>
              <div className={styles.reviewCard}>
                <div className={styles.reviewCardHeader}>
                  <SparklesIcon size={18} />
                  <span>{t("ai.aiSummary")}</span>
                </div>
                <div className={styles.reviewCardBody}>
                  <p>{"summary" in thread ? thread.summary : activeRow.snippet}</p>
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
                  <div className={styles.escalateActionWrap}>{renderEscalateActions()}</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          renderTranscriptPanel(true)
        )
      ) : (
        <div style={{ padding: "var(--space-2xl)", color: "var(--text-tertiary)", textAlign: "center" }}>{t("ai.selectConversation")}</div>
      )
    ) : selectedKb ? (
      isMobile && isPreviewOpen ? (
        <div className={styles.mobilePreviewPage}>
          <div className={styles.mobilePreviewHeader}>
            <button
              type="button"
              className={styles.mobilePreviewBack}
              onClick={() => setIsPreviewOpen(false)}
            >
              ← Back to Editor
            </button>
            <span className={styles.mobilePreviewTitle}>
              {selectedKb.name} — Live Preview
            </span>
          </div>
          <div className={styles.mobilePreviewBody}>
            <p className={styles.mobilePreviewMeta}>
              {selectedKb.contentType} · {selectedKb.dataFormat} — Uses the same AI engine as WhatsApp, Facebook, and Instagram.
            </p>
            {kbPreviewChatContent}
          </div>
        </div>
      ) : (
      <div className={`${styles.kbEditorContainer} ${isPreviewOpen ? styles.kbEditorWithPreview : ""}`}>
        <div className={styles.kbEditorHeader}>
          <div>
            <span className={styles.editorTitle}>Edit Dataset</span>
            <p className={styles.editorSubtitle}>
              Saved datasets are synced to your workspace and used by the AI on WhatsApp, Facebook, and Instagram.
            </p>
          </div>
          {saveFlash ? (
            <div className={styles.editorHeaderAside}>
              <span className={styles.saveFlashBadge}>Saved</span>
            </div>
          ) : null}
        </div>
        <div className={`${styles.kbEditorSplit} ${styles.editorLayout}`}>
          <div className={`${styles.kbTerminal} ${styles.editorPanel}`}>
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

          {isPreviewOpen && (
            <div className={`${styles.kbPreview} ${styles.previewPanel}`}>
              <div className={styles.previewPanelHeader}>
                <span className={styles.previewTitle}>
                  {selectedKb.name} — LIVE AI PREVIEW
                </span>
                <button
                  type="button"
                  className={styles.previewCloseBtn}
                  onClick={() => setIsPreviewOpen(false)}
                >
                  ← Back to Editor
                </button>
              </div>
              <p className={styles.previewDescription}>
                {selectedKb.contentType} · {selectedKb.dataFormat} — Uses the same AI engine and knowledge base as WhatsApp, Facebook, and Instagram replies.
              </p>
              {kbPreviewChatContent}
            </div>
          )}
        </div>
      </div>
      )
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
            isLoading={
              activePageQuery.isLoading ||
              (mode === "chat" && viewMode === "transcript" && messagesPageQuery.isLoading)
            }
            isError={activePageQuery.isError || messagesPageQuery.isError}
            errorMessage={activePageQuery.errorMessage ?? messagesPageQuery.errorMessage}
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
      {datasetContextMenu && contextMenuDataset ? (
        <div
          ref={datasetContextMenuRef}
          className={styles.kbContextMenu}
          style={{ left: datasetContextMenu.x, top: datasetContextMenu.y }}
          role="menu"
          aria-label={t("ai.contextMenuAria")}
        >
          <button
            type="button"
            className={styles.kbContextMenuItem}
            role="menuitem"
            disabled={duplicateDatasetMutation.isPending}
            onClick={handleDuplicateDataset}
          >
            {t("ai.contextDuplicate")}
          </button>
          <button
            type="button"
            className={`${styles.kbContextMenuItem} ${styles.kbContextMenuItemDanger}`}
            role="menuitem"
            onClick={requestDeleteDataset}
          >
            {t("ai.contextDelete")}
          </button>
        </div>
      ) : null}
      {deleteDatasetModalOpen && pendingDeleteDataset ? (
        <div
          className={styles.confirmBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setDeleteDatasetModalOpen(false);
              setPendingDeleteDatasetId(null);
            }
          }}
        >
          <div className={styles.confirmModal} role="dialog" aria-modal="true" aria-labelledby="delete-dataset-title">
            <h2 className={styles.confirmModalTitle} id="delete-dataset-title">
              {t("ai.deleteDatasetConfirmTitle")}
            </h2>
            <p className={styles.confirmModalHint}>
              {t("ai.deleteDatasetConfirmBody")}
              <br />
              <strong>{pendingDeleteDataset.name}</strong>
            </p>
            <div className={styles.confirmModalActions}>
              <button
                type="button"
                className={styles.confirmBtnSecondary}
                onClick={() => {
                  setDeleteDatasetModalOpen(false);
                  setPendingDeleteDatasetId(null);
                }}
              >
                {t("flows.cancel")}
              </button>
              <button
                type="button"
                className={styles.confirmBtnDanger}
                disabled={deleteDatasetMutation.isPending}
                onClick={() => void confirmDeleteDataset()}
              >
                {deleteDatasetMutation.isPending ? t("support.emptyTrashPending") : t("ai.contextDelete")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {emptyTrashModalOpen ? (
        <div
          className={styles.confirmBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEmptyTrashModalOpen(false);
          }}
        >
          <div className={styles.confirmModal} role="dialog" aria-modal="true" aria-labelledby="ai-empty-trash-title">
            <h2 className={styles.confirmModalTitle} id="ai-empty-trash-title">
              {t("support.emptyTrashConfirmTitle")}
            </h2>
            <p className={styles.confirmModalHint}>{t("support.emptyTrashConfirmBody")}</p>
            <div className={styles.confirmModalActions}>
              <button type="button" className={styles.confirmBtnSecondary} onClick={() => setEmptyTrashModalOpen(false)}>
                {t("flows.cancel")}
              </button>
              <button
                type="button"
                className={styles.confirmBtnDanger}
                disabled={emptyTrashMutation.isPending}
                onClick={() => void confirmEmptyTrash()}
              >
                {emptyTrashMutation.isPending ? t("support.emptyTrashPending") : t("support.emptyTrash")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <PageToast message={pageError} onDismiss={() => setPageError(null)} />
      {demoSaveMessage ? (
        <PageToast
          message={demoSaveMessage}
          variant="success"
          onDismiss={clearDemoSaveMessage}
          autoHideMs={4000}
        />
      ) : null}
    </div>
  );
}
