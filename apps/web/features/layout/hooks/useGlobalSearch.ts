"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchConversations } from "@/features/chat/services/conversationsApi";
import { fetchLeads } from "@/features/qualifications/services/qualificationsApi";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import type { TranslationKey } from "@/lib/i18n/translations";
import { hasFeature, type FeatureAccessMap } from "@/lib/permissions";
import { queryKeys } from "@/services/api/queryKeys";
import { matchNavItems } from "../services/globalSearchNav";

export type GlobalSearchResultType = "conversation-support" | "conversation-ai" | "applicant" | "nav";

export type GlobalSearchResult = {
  id: string;
  type: GlobalSearchResultType;
  title: string;
  subtitle?: string;
  href: string;
  badge?: string;
};

export type GlobalSearchGroupKey = "conversations" | "applicants" | "goTo";

export type GlobalSearchGroup = {
  key: GlobalSearchGroupKey;
  labelKey: TranslationKey;
  results: GlobalSearchResult[];
};

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

function conversationHref(source: string, id: string): string {
  if (source === "ai") {
    return `/ai-responses?thread=${encodeURIComponent(id)}`;
  }
  return `/customer-support?thread=${encodeURIComponent(id)}`;
}

function conversationType(source: string): GlobalSearchResultType {
  return source === "ai" ? "conversation-ai" : "conversation-support";
}

export function useGlobalSearch(
  query: string,
  access: FeatureAccessMap,
  translate: (key: TranslationKey) => string,
) {
  const apiEnabled = useApiQueriesEnabled();
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const canSearchSupport =
    hasFeature(access, "handleConversations") || hasFeature(access, "assignConversations");
  const canSearchAi = hasFeature(access, "viewAiResponses");
  const canSearchLeads = hasFeature(access, "viewQualifications");
  const shouldFetchApi = debouncedQuery.length >= 2;

  const supportQuery = useQuery({
    queryKey: queryKeys.globalSearch(`support:${debouncedQuery}`),
    queryFn: () =>
      fetchConversations({
        search: debouncedQuery,
        limit: 5,
        source: "support",
        includeEscalated: true,
      }),
    enabled: apiEnabled && shouldFetchApi && canSearchSupport,
    staleTime: 30_000,
  });

  const aiQuery = useQuery({
    queryKey: queryKeys.globalSearch(`ai:${debouncedQuery}`),
    queryFn: () =>
      fetchConversations({
        search: debouncedQuery,
        limit: 5,
        source: "ai",
      }),
    enabled: apiEnabled && shouldFetchApi && canSearchAi,
    staleTime: 30_000,
  });

  const leadsQuery = useQuery({
    queryKey: queryKeys.globalSearch(`leads:${debouncedQuery}`),
    queryFn: () =>
      fetchLeads({
        search: debouncedQuery,
        limit: 5,
      }),
    enabled: apiEnabled && shouldFetchApi && canSearchLeads,
    staleTime: 30_000,
  });

  const navResults = useMemo(() => {
    if (!debouncedQuery) return [];
    return matchNavItems(debouncedQuery, access, translate).map((item) => ({
      id: item.id,
      type: "nav" as const,
      title: item.title,
      href: item.href,
    }));
  }, [access, debouncedQuery, translate]);

  const groups = useMemo((): GlobalSearchGroup[] => {
    const next: GlobalSearchGroup[] = [];
    const conversationResults: GlobalSearchResult[] = [];

    if (canSearchSupport && supportQuery.data?.conversations) {
      for (const row of supportQuery.data.conversations) {
        if (row.source === "ai" && !row.isEscalated) continue;
        conversationResults.push({
          id: `conv-support-${row.id}`,
          type: conversationType(row.source),
          title: row.customerName,
          subtitle: row.lastMessageSnippet ?? row.customerRef ?? undefined,
          href: conversationHref(row.source, row.id),
          badge: row.channel,
        });
      }
    }

    if (canSearchAi && aiQuery.data?.conversations) {
      for (const row of aiQuery.data.conversations) {
        conversationResults.push({
          id: `conv-ai-${row.id}`,
          type: "conversation-ai",
          title: row.customerName,
          subtitle: row.lastMessageSnippet ?? row.customerRef ?? undefined,
          href: conversationHref("ai", row.id),
          badge: row.channel,
        });
      }
    }

    const dedupedConversations = conversationResults.filter(
      (item, index, list) => list.findIndex((entry) => entry.href === item.href) === index,
    );

    if (dedupedConversations.length > 0) {
      next.push({
        key: "conversations",
        labelKey: "header.searchConversations",
        results: dedupedConversations.slice(0, 5),
      });
    }

    if (canSearchLeads && leadsQuery.data?.leads.length) {
      next.push({
        key: "applicants",
        labelKey: "header.searchApplicants",
        results: leadsQuery.data.leads.map((lead) => ({
          id: `lead-${lead.id}`,
          type: "applicant" as const,
          title: lead.fullName,
          subtitle: [lead.phone, lead.referenceCode].filter(Boolean).join(" · ") || undefined,
          href: `/qualifications?search=${encodeURIComponent(lead.fullName || lead.referenceCode)}`,
        })),
      });
    }

    if (navResults.length > 0) {
      next.push({
        key: "goTo",
        labelKey: "header.searchGoTo",
        results: navResults,
      });
    }

    return next;
  }, [
    aiQuery.data?.conversations,
    canSearchAi,
    canSearchLeads,
    canSearchSupport,
    leadsQuery.data?.leads,
    navResults,
    supportQuery.data?.conversations,
  ]);

  const flatResults = useMemo(() => groups.flatMap((group) => group.results), [groups]);

  const isLoading =
    shouldFetchApi &&
    ((canSearchSupport && supportQuery.isFetching) ||
      (canSearchAi && aiQuery.isFetching) ||
      (canSearchLeads && leadsQuery.isFetching));

  const hasQuery = debouncedQuery.length > 0;
  const isEmpty = hasQuery && !isLoading && flatResults.length === 0;

  return {
    debouncedQuery,
    groups,
    flatResults,
    isLoading,
    isEmpty,
    hasQuery,
  };
}
