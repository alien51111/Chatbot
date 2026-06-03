"use client";

import { useMemo } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/services/api/client";

export type UsePageQueryOptions<TData> = {
  isEmpty?: (data: TData | undefined) => boolean;
  errorFallback?: string;
};

export type PageQueryState = {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  errorMessage: string | null;
};

function defaultIsEmpty<TData>(data: TData | undefined): boolean {
  if (data == null) return true;
  if (Array.isArray(data)) return data.length === 0;
  if (typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) return record.items.length === 0;
    if (Array.isArray(record.data)) return record.data.length === 0;
    if (Array.isArray(record.conversations)) return record.conversations.length === 0;
    if (Array.isArray(record.leads)) return record.leads.length === 0;
    if (Array.isArray(record.users)) return record.users.length === 0;
    if (Array.isArray(record.datasets)) return record.datasets.length === 0;
    if (Array.isArray(record.notifications)) return record.notifications.length === 0;
  }
  return false;
}

export function usePageQuery<TData>(
  query: UseQueryResult<TData, unknown>,
  options?: UsePageQueryOptions<TData>,
): PageQueryState {
  const isEmptyFn = options?.isEmpty ?? defaultIsEmpty;

  const isEmpty = useMemo(() => {
    if (query.isLoading || query.isError) return false;
    return isEmptyFn(query.data);
  }, [query.isLoading, query.isError, query.data, isEmptyFn]);

  const errorMessage = useMemo(() => {
    if (!query.isError) return null;
    return getApiErrorMessage(query.error, options?.errorFallback ?? "Something went wrong.");
  }, [query.isError, query.error, options?.errorFallback]);

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    isEmpty,
    errorMessage,
  };
}
