import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthSession, AuthUser } from "../types/authTypes";

const AUTH_STORAGE_KEY = "vitas-auth.v1";

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  setSession: (session: AuthSession) => void;
  clearSession: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      setSession: (session) =>
        set({
          accessToken: session.accessToken,
          user: session.user,
        }),
      clearSession: () =>
        set({
          accessToken: null,
          user: null,
        }),
      isAuthenticated: () => Boolean(get().accessToken && get().user),
    }),
    {
      name: AUTH_STORAGE_KEY,
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
      }),
    },
  ),
);

export function getAuthToken(): string | null {
  return useAuthStore.getState().accessToken;
}
