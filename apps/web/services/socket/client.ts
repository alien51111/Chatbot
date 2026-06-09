import type { QueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import {
  attachSocketListeners,
  detachSocketListeners,
  resetSocketEphemeralState,
} from "./listeners";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

let socket: Socket | null = null;
let queryClientRef: QueryClient | null = null;
let lifecycleBound = false;

function bindSocketLifecycle(instance: Socket): void {
  if (lifecycleBound) return;
  lifecycleBound = true;

  instance.on("connect", () => {
    if (queryClientRef) {
      attachSocketListeners(instance, queryClientRef);
    }
  });

  instance.on("disconnect", () => {
    detachSocketListeners(instance);
    resetSocketEphemeralState();
  });
}

function tryAttachListeners(instance: Socket): void {
  if (queryClientRef && instance.connected) {
    attachSocketListeners(instance, queryClientRef);
  }
}

export function setSocketQueryClient(queryClient: QueryClient): void {
  queryClientRef = queryClient;
  if (socket) {
    tryAttachListeners(socket);
  }
}

export function connectSocket(accessToken: string): Socket | null {
  if (!SOCKET_URL) {
    return null;
  }

  if (socket?.connected) {
    tryAttachListeners(socket);
    return socket;
  }

  if (socket) {
    socket.auth = { token: accessToken };
    bindSocketLifecycle(socket);
    socket.connect();
    return socket;
  }

  socket = io(SOCKET_URL, {
    autoConnect: true,
    auth: { token: accessToken },
    transports: ["websocket", "polling"],
  });

  bindSocketLifecycle(socket);
  return socket;
}

export function disconnectSocket(): void {
  if (!socket) return;

  detachSocketListeners(socket);
  resetSocketEphemeralState();
  socket.disconnect();
  socket = null;
  lifecycleBound = false;
}

export function getSocket(): Socket | null {
  return socket;
}
