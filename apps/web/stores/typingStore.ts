"use client";

import { create } from "zustand";

type TypingState = {
  /** Ephemeral per-conversation typing flag (any participant). */
  byConversation: Record<string, boolean>;
  setTyping: (conversationId: string, isTyping: boolean) => void;
  reset: () => void;
};

export const useTypingStore = create<TypingState>((set) => ({
  byConversation: {},

  setTyping: (conversationId, isTyping) => {
    set((state) => {
      if (!isTyping) {
        if (!state.byConversation[conversationId]) return state;
        const next = { ...state.byConversation };
        delete next[conversationId];
        return { byConversation: next };
      }
      if (state.byConversation[conversationId]) return state;
      return {
        byConversation: { ...state.byConversation, [conversationId]: true },
      };
    });
  },

  reset: () => {
    set({ byConversation: {} });
  },
}));

export function useTypingIndicator(conversationId: string | null | undefined): boolean {
  return useTypingStore((state) =>
    conversationId ? Boolean(state.byConversation[conversationId]) : false,
  );
}
