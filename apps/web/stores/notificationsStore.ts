import { create } from "zustand";
import type { NotificationNewPayload } from "@/services/socket/types";
import { isNotificationWithinRetention } from "@/lib/notifications/retention";

export type InAppNotification = NotificationNewPayload & {
  read: boolean;
};

type NotificationsState = {
  unreadCount: number;
  items: InAppNotification[];
  hydrated: boolean;
  addNotification: (payload: NotificationNewPayload) => void;
  hydrate: (payloads: NotificationNewPayload[]) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  removeExpired: () => void;
  clearAll: () => void;
  reset: () => void;
};

const INITIAL_STATE = {
  unreadCount: 0,
  items: [] as InAppNotification[],
  hydrated: false,
};

function toInAppNotification(payload: NotificationNewPayload): InAppNotification {
  return {
    ...payload,
    read: Boolean(payload.readAt),
  };
}

function filterRecent(items: InAppNotification[]): InAppNotification[] {
  return items.filter((item) => isNotificationWithinRetention(item.createdAt));
}

function countUnread(items: InAppNotification[]): number {
  return items.filter((item) => !item.read).length;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  ...INITIAL_STATE,

  addNotification: (payload) => {
    if (!isNotificationWithinRetention(payload.createdAt)) return;

    const notification = toInAppNotification(payload);
    set((state) => {
      if (state.items.some((item) => item.id === notification.id)) {
        return state;
      }
      return {
        unreadCount: notification.read ? state.unreadCount : state.unreadCount + 1,
        items: [notification, ...state.items],
      };
    });
  },

  hydrate: (payloads) => {
    const items = filterRecent(payloads.map(toInAppNotification));
    set({
      items,
      unreadCount: countUnread(items),
      hydrated: true,
    });
  },

  markRead: (id) => {
    set((state) => {
      let decremented = false;
      const items = state.items.map((item) => {
        if (item.id !== id || item.read) return item;
        decremented = true;
        return { ...item, read: true, readAt: item.readAt ?? new Date().toISOString() };
      });
      return {
        items,
        unreadCount: decremented ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      };
    });
  },

  markAllRead: () => {
    set((state) => ({
      unreadCount: 0,
      items: state.items.map((item) =>
        item.read ? item : { ...item, read: true, readAt: item.readAt ?? new Date().toISOString() },
      ),
    }));
  },

  removeExpired: () => {
    set((state) => {
      const items = filterRecent(state.items);
      if (items.length === state.items.length) return state;
      return {
        items,
        unreadCount: countUnread(items),
      };
    });
  },

  clearAll: () => {
    set(INITIAL_STATE);
  },

  reset: () => {
    set(INITIAL_STATE);
  },
}));

export function getNotificationsUnreadCount(): number {
  return useNotificationsStore.getState().unreadCount;
}
