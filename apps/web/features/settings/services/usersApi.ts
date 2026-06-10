"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, isTenantApiReady } from "@/services/api/client";
import { queryKeys } from "@/services/api/queryKeys";
import { useApiQueriesEnabled } from "@/lib/hooks/useApiQueriesEnabled";
import {
  assertMockWritesAllowed,
  findMockUser,
  getMockUsers,
  isMockDataEnabled,
} from "@/lib/mockData";

export type TeamUser = {
  id: string;
  companyId: string;
  email: string;
  fullName: string;
  role: string;
  permissions: string[];
  isActive: boolean;
  joinedAt: string;
};

export type UsersListParams = {
  limit?: number;
  offset?: number;
  /** When true, returns deactivated members as well (default: active only). */
  includeInactive?: boolean;
};

export type UsersListResponse = {
  users: TeamUser[];
  limit: number;
  offset: number;
};

export type UserResponse = {
  user: TeamUser;
};

export type InviteUserPayload = {
  email: string;
  fullName: string;
  role: string;
};

export type UpdateUserPayload = Partial<{
  fullName: string;
  email: string;
  role: string;
  permissions: string[];
  isActive: boolean;
}>;

export type UpdateUserRolePayload = {
  role: string;
  permissions?: string[];
};

function isApiEnabled() {
  return isMockDataEnabled() || isTenantApiReady();
}

function buildUsersQuery(params?: UsersListParams): string {
  const query = new URLSearchParams();
  if (params?.limit != null) query.set("limit", String(params.limit));
  if (params?.offset != null) query.set("offset", String(params.offset));
  if (params?.includeInactive) query.set("includeInactive", "true");
  const suffix = query.toString();
  return suffix ? `?${suffix}` : "";
}

export async function fetchUsers(params?: UsersListParams): Promise<UsersListResponse> {
  if (isMockDataEnabled()) {
    const users = getMockUsers(params?.includeInactive ?? false);
    return { users, limit: params?.limit ?? users.length, offset: params?.offset ?? 0 };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<UsersListResponse>(`/users${buildUsersQuery(params)}`);
}

export async function fetchUser(userId: string): Promise<UserResponse> {
  if (isMockDataEnabled()) {
    const user = findMockUser(userId);
    if (!user) throw new Error("User not found in demo data");
    return { user };
  }

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<UserResponse>(`/users/${userId}`);
}

export async function inviteUser(payload: InviteUserPayload): Promise<UserResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<UserResponse>("/users/invite", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateUser(
  userId: string,
  payload: UpdateUserPayload,
): Promise<UserResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<UserResponse>(`/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function updateUserRole(
  userId: string,
  payload: UpdateUserRolePayload,
): Promise<UserResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<UserResponse>(`/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deactivateUser(userId: string): Promise<UserResponse> {
  assertMockWritesAllowed();

  if (!isApiEnabled()) {
    throw new Error("API is not configured");
  }

  return apiFetch<UserResponse>(`/users/${userId}`, {
    method: "DELETE",
  });
}

export function useUsersQuery(params?: UsersListParams) {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.users.list({
      limit: String(params?.limit ?? 50),
      offset: String(params?.offset ?? 0),
    }),
    queryFn: () => fetchUsers(params),
    enabled: apiEnabled,
  });
}

export function useUserQuery(userId: string | null | undefined) {
  const apiEnabled = useApiQueriesEnabled();

  return useQuery({
    queryKey: queryKeys.users.detail(userId ?? ""),
    queryFn: () => fetchUser(userId!),
    enabled: apiEnabled && Boolean(userId),
  });
}

export function useInviteUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InviteUserPayload) => inviteUser(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: UpdateUserPayload }) =>
      updateUser(userId, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.detail(variables.userId) });
    },
  });
}

export function useUpdateUserRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: UpdateUserRolePayload }) =>
      updateUserRole(userId, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.detail(variables.userId) });
    },
  });
}

export function useDeactivateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => deactivateUser(userId),
    onSuccess: (_data, userId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.detail(userId) });
    },
  });
}

export { isApiEnabled as isUsersApiEnabled };
