"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import styles from "./CustomerSupportPage.module.css";
import ChatLayout, {
  FilterGroup,
  FilterItem,
  ConversationCard,
  ChatHeader,
  MessageBubble,
  ReplyBox,
  type ChatMobilePanel,
  type SupportConversationMenuAction,
} from "@/features/chat/components/ChatLayout";
import AssignConversationPopover from "@/features/chat/components/AssignConversationPopover";
import { useCanAssignConversations, useHasFeature } from "@/features/auth/hooks/useFeatureAccess";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useCompanySettings } from "@/lib/context/CompanySettingsContext";
import { formatRoleLabel, memberInitials } from "@/lib/roleLabels";
import { useTeamMembersQuery, type TeamMemberOption } from "@/features/chat/services/teamApi";
import {
  useConversationsQuery,
  useUpdateConversationMutation,
  useArchiveConversationMutation,
  useReopenConversationMutation,
  useEmptyTrashMutation,
  useAssignConversationMutation,
  useUnassignConversationMutation,
  findApiConversationInCache,
} from "@/features/chat/services/conversationsApi";
import { useMessagesQuery, useSendMessageMutation } from "@/features/chat/services/messagesApi";
import { mapConversationToPlatform, supportStatusToApiStatus } from "@/features/chat/services/mapConversationToPlatform";
import { buildSupportThread } from "@/features/chat/services/mapMessagesToThread";
import { buildTeamByProfileId } from "@/features/chat/services/resolveAgentMessageLabel";
import { useUpsertQualificationFromConversationMutation, useLeadsQuery } from "@/features/qualifications/services/qualificationsApi";
import type { ConversationQualificationStatus } from "@/features/chat/components/ChatLayout";
import {
  MoreIcon,
  UsersIcon,
  InboxIcon,
  StarIcon,
  TrashIcon,
  DocumentIcon,
  WarningIcon,
  QuestionIcon,
  ArchiveIcon,
  TrendingUpIcon,
  DoubleCheckIcon,
  CheckCircleIcon,
  SearchIcon,
  MenuIcon,
  ChevronDownIcon,
} from "@/components/icons";
import type { SupportThread } from "@/features/chat/services/chatThreadContent";
import type { PlatformConversation, PlatformChannel } from "@/features/chat/services/platformConversations";
import {
  filterSupportInbox,
  effectiveSupportStatus,
  getSupportInboxFilterCounts,
  inboxChannelToPlatformChannel,
  platformChannelToCardChannel,
  type InboxChannelFilter,
  type SupportIssueFilter,
  type SupportMenuFilter,
  type SupportStatusFilter,
} from "@/features/chat/services/inboxFilters";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useIsNarrowMobile } from "@/hooks/useIsNarrowMobile";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import PageToast from "@/features/layout/components/PageToast";
import { getApiErrorMessage } from "@/services/api/client";
import { useQueryClient } from "@tanstack/react-query";

function FacebookIconLocal({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function InstagramIconLocal({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
    </svg>
  );
}

function WhatsAppIconLocal({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

const ISSUE_LABEL_KEYS: Record<"complaint" | "general" | "loan" | "other", TranslationKey> = {
  complaint: "support.issue.complaint",
  general: "support.issue.general",
  loan: "support.issue.loan",
  other: "support.issue.other",
};

function listHeading(
  menu: SupportMenuFilter,
  channel: InboxChannelFilter,
  status: SupportStatusFilter,
  issue: SupportIssueFilter,
  agentName: string | null,
  translate: (key: TranslationKey) => string,
): string {
  const menuWord: Record<SupportMenuFilter, TranslationKey> = {
    inbox: "support.inbox",
    important: "support.important",
    drafts: "support.drafts",
    trash: "support.trash",
    myAssigned: "support.myAssigned",
    teamQueue: "support.teamQueue",
  };
  const parts = [translate(menuWord[menu])];
  if (agentName) {
    parts.push(agentName);
  }
  if (channel !== "all") {
    const label = inboxChannelToPlatformChannel(channel);
    if (label) parts.push(label);
  }
  if (status !== "all") {
    const statusKey: Record<string, TranslationKey> = {
      unread: "support.unread",
      in_progress: "support.inProgress",
      resolved: "support.resolved",
      escalated: "support.escalated",
    };
    parts.push(statusKey[status] ? translate(statusKey[status]!) : status);
  }
  if (issue !== "all") {
    const issueKey = ISSUE_LABEL_KEYS[issue as keyof typeof ISSUE_LABEL_KEYS];
    if (issueKey) parts.push(translate(issueKey));
  }
  return parts.join(" · ");
}

function platformToInboxChannel(ch: PlatformChannel): InboxChannelFilter {
  if (ch === "Facebook") return "facebook";
  if (ch === "Instagram") return "instagram";
  return "whatsapp";
}

function mapApiConversations(
  rows: import("@/services/socket/types").ApiConversation[],
  teamMembers: TeamMemberOption[],
  timeZone: string,
): PlatformConversation[] {
  return rows
    // Native support conversations + AI conversations escalated to support.
    .filter((row) => row.source !== "ai" || row.isEscalated)
    .map((row) => {
      const member = teamMembers.find((m) => m.id === row.assignedAgentId);
      return mapConversationToPlatform(row, member?.fullName, timeZone);
    });
}

function CustomerSupportPageContent() {
  const { t } = useLanguage();
  const { workspaceTimezone } = useCompanySettings();
  const queryClient = useQueryClient();
  const canAssignConversations = useCanAssignConversations();
  const canViewQualifications = useHasFeature("viewQualifications");
  const upsertQualificationMutation = useUpsertQualificationFromConversationMutation();
  const leadsQuery = useLeadsQuery({ limit: 200 });
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id;
  const currentUserRole = currentUser?.role;
  const isAdminView = currentUserRole === "admin";
  const searchParams = useSearchParams();
  const escalatedDeepLink = searchParams.get("status") === "escalated";
  const threadFromUrl = searchParams.get("thread");
  const isMobile = useIsNarrowMobile();
  const [isPanel1Visible, setIsPanel1Visible] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<ChatMobilePanel>("list");

  const [menuFilter, setMenuFilter] = useState<SupportMenuFilter>("inbox");
  const [channelFilter, setChannelFilter] = useState<InboxChannelFilter>("all");
  const [statusFilter, setStatusFilter] = useState<SupportStatusFilter>(escalatedDeepLink ? "escalated" : "all");
  const [issueFilter, setIssueFilter] = useState<SupportIssueFilter>("all");
  const [selectedAgentId, setSelectedAgentId] = useState<string | "all">("all");
  const [agentPickerOpen, setAgentPickerOpen] = useState(false);
  const agentPickerRef = useRef<HTMLDivElement | null>(null);
  const [listSearchOpen, setListSearchOpen] = useState(false);
  const [listSearchQuery, setListSearchQuery] = useState("");
  const listSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState("");
  const threadSearchInputRef = useRef<HTMLInputElement | null>(null);
  const searchFromUrl = searchParams.get("search");

  useEffect(() => {
    if (!searchFromUrl) return;
    setListSearchQuery(searchFromUrl);
    setListSearchOpen(true);
  }, [searchFromUrl]);

  useEffect(() => {
    if (!listSearchOpen) return;
    listSearchInputRef.current?.focus();
  }, [listSearchOpen]);

  useEffect(() => {
    if (!threadSearchOpen) return;
    threadSearchInputRef.current?.focus();
  }, [threadSearchOpen]);

  useEffect(() => {
    if (!agentPickerOpen) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (agentPickerRef.current?.contains(event.target as Node)) return;
      setAgentPickerOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [agentPickerOpen]);

  const effectiveAssignedAgentId = isAdminView && selectedAgentId !== "all" ? selectedAgentId : undefined;
  const isTrashView = menuFilter === "trash";
  const serverSearch = listSearchQuery.trim() || undefined;
  const supportListParams = {
    limit: 100,
    inTrash: false as const,
    includeEscalated: true as const,
    assignedAgentId: effectiveAssignedAgentId,
    search: serverSearch,
  };
  const supportTrashParams = {
    limit: 100,
    inTrash: true as const,
    includeEscalated: true as const,
    assignedAgentId: effectiveAssignedAgentId,
    search: serverSearch,
  };
  const inboxQuery = useConversationsQuery(supportListParams);
  const trashQuery = useConversationsQuery(supportTrashParams);
  const activeListQuery = isTrashView ? trashQuery : inboxQuery;
  const pageQuery = usePageQuery(activeListQuery, {
    isEmpty: () => false,
    errorFallback: t("support.error.loadInboxFailed"),
  });

  const teamQuery = useTeamMembersQuery(canAssignConversations || isAdminView);
  const teamMembers = teamQuery.data ?? [];
  const supportAgents = useMemo(
    () =>
      teamMembers.filter((member) =>
        ["support_agent", "support", "agent", "customer_support"].includes(member.role),
      ),
    [teamMembers],
  );
  const selectedAgent = useMemo(
    () => supportAgents.find((agent) => agent.id === selectedAgentId) ?? null,
    [selectedAgentId, supportAgents],
  );

  const updateConversationMutation = useUpdateConversationMutation();
  const archiveConversationMutation = useArchiveConversationMutation();
  const reopenConversationMutation = useReopenConversationMutation();
  const emptyTrashMutation = useEmptyTrashMutation();
  const assignMutation = useAssignConversationMutation();
  const unassignMutation = useUnassignConversationMutation();
  const sendMessageMutation = useSendMessageMutation();

  const conversations = useMemo(
    () => mapApiConversations(activeListQuery.data?.conversations ?? [], teamMembers, workspaceTimezone),
    [activeListQuery.data?.conversations, teamMembers, workspaceTimezone],
  );

  const inboxConversations = useMemo(
    () => mapApiConversations(inboxQuery.data?.conversations ?? [], teamMembers, workspaceTimezone),
    [inboxQuery.data?.conversations, teamMembers, workspaceTimezone],
  );

  const [assignOpenId, setAssignOpenId] = useState<string | null>(null);
  const assignAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const fc = useMemo(() => {
    const base = getSupportInboxFilterCounts(inboxConversations, currentUserId);
    return {
      ...base,
      menu: {
        ...base.menu,
        trash: trashQuery.data?.total ?? 0,
      },
    };
  }, [inboxConversations, currentUserId, trashQuery.data?.total]);

  const filteredByRules = useMemo(
    () => filterSupportInbox(conversations, menuFilter, channelFilter, statusFilter, issueFilter, currentUserId),
    [conversations, menuFilter, channelFilter, statusFilter, issueFilter, currentUserId],
  );
  const filtered = useMemo(() => {
    const q = listSearchQuery.trim().toLowerCase();
    if (!q) return filteredByRules;
    return filteredByRules.filter((c) => c.name.toLowerCase().includes(q) || c.snippet.toLowerCase().includes(q));
  }, [filteredByRules, listSearchQuery]);

  const resolveAssignee = useCallback(
    (conversation: PlatformConversation) => {
      if (!conversation.handlerAgent && !conversation.assignedAgentId) return null;
      const member = teamMembers.find((m) => m.id === conversation.assignedAgentId);
      const name = conversation.handlerAgent ?? member?.fullName ?? "Assigned";
      return {
        id: conversation.assignedAgentId,
        name,
        initials: member?.initials ?? memberInitials(name),
      };
    },
    [teamMembers],
  );

  const handleAssignMember = useCallback(
    async (conversationId: string, member: TeamMemberOption) => {
      setAssignOpenId(null);
      try {
        await assignMutation.mutateAsync({ conversationId, agentId: member.id });
      } catch (error) {
        setPageError(getApiErrorMessage(error, t("support.error.assignFailed")));
      }
    },
    [assignMutation, t],
  );

  const handleUnassign = useCallback(
    async (conversationId: string) => {
      setAssignOpenId(null);
      try {
        await unassignMutation.mutateAsync(conversationId);
      } catch (error) {
        setPageError(getApiErrorMessage(error, t("support.error.assignFailed")));
      }
    },
    [unassignMutation, t],
  );

  const [selectedId, setSelectedId] = useState<string | null>(threadFromUrl);

  useEffect(() => {
    setThreadSearchOpen(false);
    setThreadSearchQuery("");
  }, [selectedId]);

  useEffect(() => {
    let cancelled = false;
    const pickSelection = () => {
      if (cancelled) return;
      if (filtered.length === 0) {
        setSelectedId((cur) => (cur === null ? cur : null));
        return;
      }
      if (threadFromUrl && filtered.some((c) => c.id === threadFromUrl)) {
        setSelectedId((cur) => (cur === threadFromUrl ? cur : threadFromUrl));
        if (isMobile) setMobilePanel("chat");
        return;
      }
      setSelectedId((cur) => {
        if (cur && filtered.some((c) => c.id === cur)) return cur;
        return filtered[0]!.id;
      });
    };
    queueMicrotask(pickSelection);
    return () => {
      cancelled = true;
    };
  }, [filtered, threadFromUrl, isMobile]);

  const afterFilterNav = (goList: boolean) => {
    if (isMobile) setMobilePanel(goList ? "list" : "filters");
  };

  const openThread = (id: string) => {
    setSelectedId(id);
    if (isMobile) setMobilePanel("chat");
  };

  const goChatIfMobile = useCallback(() => {
    if (isMobile) setMobilePanel("chat");
  }, [isMobile]);

  const handleSupportContext = useCallback(
    (convId: string, action: SupportConversationMenuAction) => {
      const applyConversationUpdate = async (
        payload: Parameters<typeof updateConversationMutation.mutateAsync>[0]["payload"],
      ) => {
        try {
          await updateConversationMutation.mutateAsync({ conversationId: convId, payload });
        } catch (error) {
          setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
        }
      };

      switch (action.type) {
        case "setConversationStatus": {
          const st = action.status;
          void applyConversationUpdate(supportStatusToApiStatus(st));
          setMenuFilter("inbox");
          setStatusFilter(st === "escalated" ? "escalated" : st);
          setSelectedId(convId);
          goChatIfMobile();
          break;
        }
        case "setConversationIssue": {
          const iss = action.issue;
          void applyConversationUpdate({ issueType: iss });
          setMenuFilter("inbox");
          setIssueFilter(iss);
          setSelectedId(convId);
          goChatIfMobile();
          break;
        }
        case "markImportant": {
          const apiConv = findApiConversationInCache(queryClient, convId);
          const tags = [...(apiConv?.tags ?? [])];
          if (!tags.includes("important")) tags.push("important");
          void applyConversationUpdate({ tags });
          setMenuFilter("important");
          setSelectedId(convId);
          goChatIfMobile();
          break;
        }
        case "moveToTrash": {
          void archiveConversationMutation
            .mutateAsync(convId)
            .catch((error) => {
              setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
            });
          setMenuFilter("trash");
          setChannelFilter("all");
          setStatusFilter("all");
          setIssueFilter("all");
          setSelectedId(convId);
          goChatIfMobile();
          break;
        }
        case "restoreFromTrash": {
          void reopenConversationMutation
            .mutateAsync(convId)
            .catch((error) => {
              setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
            });
          setMenuFilter("inbox");
          setChannelFilter("all");
          setStatusFilter("all");
          setIssueFilter("all");
          setSelectedId(convId);
          goChatIfMobile();
          break;
        }
        case "applyRowFilters": {
          const row = conversations.find((c) => c.id === convId);
          if (!row) break;
          setMenuFilter("inbox");
          setChannelFilter(platformToInboxChannel(row.channel));
          setStatusFilter(effectiveSupportStatus(row));
          setIssueFilter(row.issueType ?? "all");
          setSelectedId(convId);
          goChatIfMobile();
          break;
        }
        default:
          break;
      }
    },
    [
      archiveConversationMutation,
      reopenConversationMutation,
      conversations,
      goChatIfMobile,
      queryClient,
      t,
      updateConversationMutation,
    ],
  );

  const markImportantSelected = useCallback(() => {
    if (!selectedId) return;
    handleSupportContext(selectedId, { type: "markImportant" });
  }, [handleSupportContext, selectedId]);

  const trashSelected = useCallback(() => {
    if (!selectedId) return;
    handleSupportContext(selectedId, { type: "moveToTrash" });
  }, [handleSupportContext, selectedId]);

  const restoreSelected = useCallback(() => {
    if (!selectedId) return;
    handleSupportContext(selectedId, { type: "restoreFromTrash" });
  }, [handleSupportContext, selectedId]);

  const confirmEmptyTrash = useCallback(async () => {
    try {
      await emptyTrashMutation.mutateAsync();
      setSelectedId(null);
      setEmptyTrashModalOpen(false);
    } catch (error) {
      setPageError(getApiErrorMessage(error, t("support.error.updateFailed")));
    }
  }, [emptyTrashMutation, t]);

  const sendReply = useCallback(
    async (
      threadId: string,
      payload: {
        text: string;
        attachments: { kind: "image" | "file"; url: string; name: string }[];
        internalOnly?: boolean;
      },
    ) => {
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
      } catch (error) {
        setPageError(getApiErrorMessage(error, t("support.error.sendFailed")));
      }
    },
    [sendMessageMutation, t],
  );

  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [qualFlash, setQualFlash] = useState<string | null>(null);
  const [emptyTrashModalOpen, setEmptyTrashModalOpen] = useState(false);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const onDoc = () => setHeaderMenuOpen(false);
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [headerMenuOpen]);

  const messagesQuery = useMessagesQuery(selectedId, { limit: 100 });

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
  }, [selectedId, activeListQuery.data?.conversations, inboxQuery.data?.conversations, trashQuery.data?.conversations]);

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

  const teamByProfileId = useMemo(
    () => buildTeamByProfileId(teamMembers, currentUser),
    [teamMembers, currentUser],
  );

  const thread: SupportThread | undefined = useMemo(() => {
    if (!selectedId || !selectedApiConversation) return undefined;
    return buildSupportThread(
      selectedApiConversation,
      messagesQuery.data?.messages ?? [],
      workspaceTimezone,
      {
        teamByProfileId,
        notAssignedLabel: t("support.agentNotAssigned"),
        aiAgentLabel: t("support.aiAgentLabel"),
      },
    );
  }, [selectedId, selectedApiConversation, messagesQuery.data?.messages, workspaceTimezone, teamByProfileId, t]);

  const visibleThreadMessages = useMemo(() => {
    if (!thread) return [];
    const q = threadSearchQuery.trim().toLowerCase();
    if (!q) return thread.messages;
    return thread.messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [thread, threadSearchQuery]);

  const activeRow = filtered.find((c) => c.id === selectedId) ?? conversations.find((c) => c.id === selectedId);
  const selectedInTrash = Boolean(activeRow?.inTrash ?? selectedApiConversation?.inTrash);
  const activeAssignee = activeRow ? resolveAssignee(activeRow) : null;
  const headerAssigneeLine = activeAssignee
    ? `${t("support.assignedTo")} · ${activeAssignee.name}`
    : t("support.unassigned");

  const filterPanel = (
    <>
      {isAdminView ? (
        <div className={styles.agentsBarWrap} ref={agentPickerRef}>
          <button
            type="button"
            className={`${styles.agentsBarBtn} ${agentPickerOpen || selectedAgentId !== "all" ? styles.agentsBarBtnActive : ""}`}
            onClick={() => setAgentPickerOpen((open) => !open)}
            aria-expanded={agentPickerOpen}
            aria-haspopup="listbox"
          >
            <span className={styles.agentsBarIconWrap} aria-hidden>
              <UsersIcon size={16} />
            </span>
            <span className={styles.agentsBarText}>
              <span className={styles.agentsBarLabel}>{t("support.agents")}</span>
              <span className={styles.agentsBarSelection}>
                {selectedAgent ? selectedAgent.fullName : t("support.allAgents")}
              </span>
            </span>
            <ChevronDownIcon
              size={14}
              className={`${styles.agentsBarChevron} ${agentPickerOpen ? styles.agentsBarChevronOpen : ""}`}
            />
          </button>
          {agentPickerOpen ? (
            <div className={styles.agentPickerPanel} role="listbox" aria-label={t("support.agents")}>
              <p className={styles.agentPickerTitle}>{t("support.filterByAgent")}</p>
              <div className={styles.agentPickerList}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selectedAgentId === "all"}
                  className={`${styles.agentPickerRow} ${selectedAgentId === "all" ? styles.agentPickerRowActive : ""}`}
                  onClick={() => {
                    setSelectedAgentId("all");
                    setAgentPickerOpen(false);
                    afterFilterNav(true);
                  }}
                >
                  <span className={`${styles.agentPickerAvatar} ${styles.agentPickerAvatarAll}`}>
                    <UsersIcon size={14} />
                  </span>
                  <span className={styles.agentPickerMeta}>
                    <span className={styles.agentPickerName}>{t("support.allAgents")}</span>
                    <span className={styles.agentPickerRole}>{t("support.allAgentsHint")}</span>
                  </span>
                  {selectedAgentId === "all" ? <span className={styles.agentPickerCheck} aria-hidden>✓</span> : null}
                </button>
                {supportAgents.length === 0 ? (
                  <p className={styles.agentPickerEmpty}>{t("support.noSupportAgents")}</p>
                ) : (
                  supportAgents.map((agent) => (
                    <button
                      key={agent.id}
                      type="button"
                      role="option"
                      aria-selected={selectedAgentId === agent.id}
                      className={`${styles.agentPickerRow} ${selectedAgentId === agent.id ? styles.agentPickerRowActive : ""}`}
                      onClick={() => {
                        setSelectedAgentId(agent.id);
                        setAgentPickerOpen(false);
                        afterFilterNav(true);
                      }}
                    >
                      <span className={styles.agentPickerAvatar}>
                        {agent.initials || memberInitials(agent.fullName)}
                      </span>
                      <span className={styles.agentPickerMeta}>
                        <span className={styles.agentPickerName}>{agent.fullName}</span>
                        <span className={styles.agentPickerRole}>{formatRoleLabel(agent.role)}</span>
                      </span>
                      {selectedAgentId === agent.id ? (
                        <span className={styles.agentPickerCheck} aria-hidden>
                          ✓
                        </span>
                      ) : null}
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      <FilterGroup title={t("nav.menu")}>
        <FilterItem
          label={t("support.inbox")}
          active={menuFilter === "inbox"}
          count={fc.menu.inbox}
          icon={<InboxIcon size={16} />}
          onClick={() => {
            setMenuFilter("inbox");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.important")}
          active={menuFilter === "important"}
          count={fc.menu.important}
          icon={<StarIcon size={16} />}
          onClick={() => {
            setMenuFilter("important");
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
            setChannelFilter("all");
            setStatusFilter("all");
            setIssueFilter("all");
            afterFilterNav(true);
          }}
        />
      </FilterGroup>
      <FilterGroup title={t("support.allChannels")}>
        <FilterItem
          label={t("support.all")}
          active={channelFilter === "all"}
          count={fc.status.all}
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
          icon={
            <span style={{ color: "#1877F2" }}>
              <FacebookIconLocal size={16} />
            </span>
          }
          onClick={() => {
            setChannelFilter("facebook");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("channel.instagram")}
          active={channelFilter === "instagram"}
          count={fc.channels.instagram}
          icon={
            <span style={{ color: "#E4405F" }}>
              <InstagramIconLocal size={16} />
            </span>
          }
          onClick={() => {
            setChannelFilter("instagram");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("channel.whatsapp")}
          active={channelFilter === "whatsapp"}
          count={fc.channels.whatsapp}
          icon={
            <span style={{ color: "#25D366" }}>
              <WhatsAppIconLocal size={16} />
            </span>
          }
          onClick={() => {
            setChannelFilter("whatsapp");
            afterFilterNav(true);
          }}
        />
      </FilterGroup>
      <FilterGroup title={t("support.status")}>
        <FilterItem
          label={t("support.all")}
          active={statusFilter === "all"}
          count={fc.status.all}
          icon={<UsersIcon size={16} />}
          onClick={() => {
            setStatusFilter("all");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.unread")}
          active={statusFilter === "unread"}
          count={fc.status.unread}
          icon={<InboxIcon size={16} />}
          onClick={() => {
            setStatusFilter("unread");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.inProgress")}
          active={statusFilter === "in_progress"}
          count={fc.status.inProgress}
          icon={<TrendingUpIcon size={16} />}
          onClick={() => {
            setStatusFilter("in_progress");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.resolved")}
          active={statusFilter === "resolved"}
          count={fc.status.resolved}
          icon={<CheckCircleIcon size={16} />}
          onClick={() => {
            setStatusFilter("resolved");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.escalated")}
          active={statusFilter === "escalated"}
          count={fc.status.escalated}
          icon={<TrendingUpIcon size={16} />}
          onClick={() => {
            setStatusFilter("escalated");
            afterFilterNav(true);
          }}
        />
      </FilterGroup>
      <FilterGroup title={t("support.issueType")}>
        <FilterItem
          label={t("support.all")}
          active={issueFilter === "all"}
          count={fc.issue.all}
          icon={<UsersIcon size={16} />}
          onClick={() => {
            setIssueFilter("all");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.complaint")}
          active={issueFilter === "complaint"}
          count={fc.issue.complaint}
          icon={<WarningIcon size={16} />}
          onClick={() => {
            setIssueFilter("complaint");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.generalInquiry")}
          active={issueFilter === "general"}
          count={fc.issue.general}
          icon={<QuestionIcon size={16} />}
          onClick={() => {
            setIssueFilter("general");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.loanFollowUp")}
          active={issueFilter === "loan"}
          count={fc.issue.loan}
          icon={<DocumentIcon size={16} />}
          onClick={() => {
            setIssueFilter("loan");
            afterFilterNav(true);
          }}
        />
        <FilterItem
          label={t("support.other")}
          active={issueFilter === "other"}
          count={fc.issue.other}
          icon={<ArchiveIcon size={16} />}
          onClick={() => {
            setIssueFilter("other");
            afterFilterNav(true);
          }}
        />
      </FilterGroup>
    </>
  );

  const conversationList = (
    <>
      <div className={`${styles.convListHeader} ${listSearchOpen ? styles.convListHeaderSearchOpen : ""}`}>
        {!listSearchOpen ? (
          <>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => {
                if (isMobile) {
                  setMobilePanel("filters");
                } else {
                  setIsPanel1Visible((v) => !v);
                }
              }}
              aria-label={isMobile ? t("support.openFilters") : t("support.toggleSidebar")}
            >
              <MenuIcon size={18} />
            </button>
            <span className={styles.convListTitle}>
              {listHeading(menuFilter, channelFilter, statusFilter, issueFilter, selectedAgent?.fullName ?? null, t)}
            </span>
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
      {filtered.length === 0 ? (
        <p style={{ padding: "var(--space-lg)", color: "var(--text-tertiary)", fontSize: "var(--font-size-sm)" }}>
          {t("support.noMatches")}
        </p>
      ) : (
        filtered.map((c) => {
          const assignee = resolveAssignee(c);
          const unreadNode =
            c.readReceipt === "delivered" ? (
              <DoubleCheckIcon size={14} color="var(--brand-primary)" />
            ) : c.unread && c.unread > 0 ? (
              c.unread
            ) : undefined;
          return (
            <ConversationCard
              key={c.id}
              name={c.name}
              snippet={c.snippet}
              time={c.timeLabel}
              channel={platformChannelToCardChannel(c.channel)}
              active={c.id === selectedId}
              avatarUrl={`https://i.pravatar.cc/150?u=${encodeURIComponent(c.id)}`}
              unread={unreadNode}
              issueType={c.issueType ? t(ISSUE_LABEL_KEYS[c.issueType]) : undefined}
              onClick={() => openThread(c.id)}
              contextMeta={{
                channel: platformToInboxChannel(c.channel),
                status: effectiveSupportStatus(c),
                issue: c.issueType ?? "all",
              }}
              onSupportContextAction={(action) => handleSupportContext(c.id, action)}
              assignee={assignee}
              showAssignmentControls={canAssignConversations}
              assignMenuOpen={assignOpenId === c.id}
              assignButtonRef={assignOpenId === c.id ? assignAnchorRef : undefined}
              assignButtonLabel={t("support.assignTo")}
              reassignButtonLabel={t("support.reassign")}
              unassignedLabel={t("support.unassigned")}
              onAssignClick={(event) => {
                assignAnchorRef.current = event.currentTarget;
                setAssignOpenId((prev) => (prev === c.id ? null : c.id));
              }}
              inTrash={Boolean(c.inTrash)}
            />
          );
        })
      )}
    </>
  );

  const assignPopover =
    canAssignConversations && assignOpenId ? (
      <AssignConversationPopover
        open={Boolean(assignOpenId)}
        anchorRef={assignAnchorRef}
        members={teamMembers}
        assignedMemberId={conversations.find((c) => c.id === assignOpenId)?.assignedAgentId}
        searchPlaceholder={t("support.searchTeamMembers")}
        unassignLabel={t("support.unassign")}
        onClose={() => setAssignOpenId(null)}
        onSelect={(member) => void handleAssignMember(assignOpenId, member)}
        onUnassign={() => void handleUnassign(assignOpenId)}
      />
    ) : null;

  const activeChat =
    thread && activeRow ? (
      <>
        <div className={styles.ticketHeader}>
          <ChatHeader
            name={activeRow.name}
            phone={selectedApiConversation?.customerRef?.trim() || (thread.phone !== "—" ? thread.phone : undefined)}
            phoneLabel={activeRow.channel === "WhatsApp" ? t("channel.whatsapp") : undefined}
            assigneeLine={headerAssigneeLine}
            avatarUrl={thread.avatarUrl}
            ticketId={thread.ticketId}
            onBack={isMobile ? () => setMobilePanel("list") : undefined}
            onAssigneeClick={
              isMobile && canAssignConversations && selectedId
                ? (event) => {
                    assignAnchorRef.current = event.currentTarget;
                    setAssignOpenId((prev) => (prev === selectedId ? null : selectedId));
                  }
                : undefined
            }
            assigneeButtonRef={
              isMobile && canAssignConversations && assignOpenId === selectedId ? assignAnchorRef : undefined
            }
            assignMenuOpen={assignOpenId === selectedId}
          >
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
            <div className={styles.headerMenuWrapper} onMouseDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  setHeaderMenuOpen((v) => !v);
                }}
                aria-expanded={headerMenuOpen}
              >
                <MoreIcon size={20} />
              </button>
              {headerMenuOpen ? (
                <div className={styles.headerMenu} role="menu">
                  <button
                    type="button"
                    className={styles.headerMenuItem}
                    role="menuitem"
                    onClick={() => {
                      markImportantSelected();
                      setHeaderMenuOpen(false);
                    }}
                  >
                    {t("support.markImportant")}
                  </button>
                  {selectedInTrash ? (
                    <button
                      type="button"
                      className={styles.headerMenuItem}
                      role="menuitem"
                      onClick={() => {
                        restoreSelected();
                        setHeaderMenuOpen(false);
                      }}
                    >
                      {t("support.restoreFromTrash")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.headerMenuItem} ${styles.headerMenuItemDanger}`}
                      role="menuitem"
                      onClick={() => {
                        trashSelected();
                        setHeaderMenuOpen(false);
                      }}
                    >
                      {t("support.moveToTrash")}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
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

        {qualFlash ? <p className={styles.qualFlash}>{qualFlash}</p> : null}

        <div className={styles.messageThread}>
          {visibleThreadMessages.map((m, i) => (
            <MessageBubble
              key={i}
              sender={m.sender}
              text={m.text}
              time={m.time}
              isAgent={m.isAgent}
              agentLabel={m.agentLabel}
              avatarUrl={m.avatarUrl}
              attachmentUrl={m.attachmentUrl}
              attachmentKind={m.attachmentKind}
              attachmentName={m.attachmentName}
              internalOnly={m.internalOnly}
              enableMessageContextMenu
            />
          ))}
        </div>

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
      </>
    ) : (
      <div style={{ padding: "var(--space-2xl)", color: "var(--text-tertiary)", textAlign: "center" }}>{t("support.selectConversation")}</div>
    );

  return (
    <div id="customer-support-page">
      <ChatLayout
        panel1={filterPanel}
        panel2={
          <QueryBoundary
            isLoading={pageQuery.isLoading}
            isError={pageQuery.isError}
            errorMessage={pageQuery.errorMessage}
            isEmpty={false}
            skeletonRows={8}
          >
            {conversationList}
          </QueryBoundary>
        }
        panel3={
          <QueryBoundary
            isLoading={pageQuery.isLoading}
            isError={pageQuery.isError}
            errorMessage={pageQuery.errorMessage}
            isEmpty={false}
            skeletonRows={10}
          >
            {activeChat}
          </QueryBoundary>
        }
        panel1Title={t("support.inbox")}
        mobilePanel={mobilePanel}
        onMobilePanelChange={setMobilePanel}
        hidePanel1={!isPanel1Visible && !isMobile}
      />
      {emptyTrashModalOpen ? (
        <div
          className={styles.confirmBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEmptyTrashModalOpen(false);
          }}
        >
          <div className={styles.confirmModal} role="dialog" aria-modal="true" aria-labelledby="empty-trash-title">
            <h2 className={styles.confirmModalTitle} id="empty-trash-title">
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
      {assignPopover}
    </div>
  );
}

function LoadingInboxFallback() {
  const { t } = useLanguage();
  return (
    <div style={{ padding: "var(--space-2xl)", color: "var(--text-tertiary)", textAlign: "center" }}>
      {t("support.loadingInbox")}
    </div>
  );
}

export default function CustomerSupportPage() {
  return (
    <Suspense fallback={<LoadingInboxFallback />}>
      <CustomerSupportPageContent />
    </Suspense>
  );
}
