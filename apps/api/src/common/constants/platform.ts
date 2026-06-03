export const CHANNEL_TYPES = {
  WHATSAPP: 'whatsapp',
  FACEBOOK: 'facebook',
  INSTAGRAM: 'instagram',
  WEBSITE: 'website',
  APP: 'app',
} as const;

export type ChannelType = (typeof CHANNEL_TYPES)[keyof typeof CHANNEL_TYPES];

export const CHANNEL_CONNECTION_STATUS = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error',
  SYNCING: 'syncing',
} as const;

export type ChannelConnectionStatus =
  (typeof CHANNEL_CONNECTION_STATUS)[keyof typeof CHANNEL_CONNECTION_STATUS];

export const MEDIA_TYPES = {
  IMAGE: 'image',
  DOCUMENT: 'document',
  AUDIO: 'audio',
  VIDEO: 'video',
  TEXT: 'text',
  TEMPLATE: 'template',
} as const;

export type MediaType = (typeof MEDIA_TYPES)[keyof typeof MEDIA_TYPES];

export const REALTIME_EVENTS = {
  MESSAGE_NEW: 'message:new',
  MESSAGE_STATUS_UPDATE: 'message:status_update',
  CONVERSATION_ASSIGNED: 'conversation:assigned',
  CONVERSATION_TRANSFERRED: 'conversation:transferred',
  CONVERSATION_CLOSED: 'conversation:closed',
  CONVERSATION_REOPENED: 'conversation:reopened',
  CONVERSATION_ARCHIVED: 'conversation:archived',
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',
  NOTIFICATION_NEW: 'notification:new',
  AI_RESPONSE_READY: 'ai:response_ready',
  CHANNEL_STATUS: 'channel:status',
  AUTOMATION_TRIGGERED: 'automation:triggered',
} as const;

export type RealtimeEvent =
  (typeof REALTIME_EVENTS)[keyof typeof REALTIME_EVENTS];
