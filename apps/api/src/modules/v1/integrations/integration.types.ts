export const INTEGRATION_CHANNELS = [
  'whatsapp',
  'facebook',
  'instagram',
  'website',
] as const;

export type IntegrationChannel = (typeof INTEGRATION_CHANNELS)[number];

export type WhatsAppCredentials = {
  phoneNumberId?: string;
  accessToken?: string;
  appSecret?: string;
  webhookVerifyToken?: string;
  businessAccountId?: string;
};

export type FacebookCredentials = {
  pageId?: string;
  pageAccessToken?: string;
  appSecret?: string;
  webhookVerifyToken?: string;
};

export type InstagramCredentials = {
  igAccountId?: string;
  pageAccessToken?: string;
  appSecret?: string;
  webhookVerifyToken?: string;
};

export type WebsiteCredentials = Record<string, unknown>;

export type IntegrationCredentials =
  | WhatsAppCredentials
  | FacebookCredentials
  | InstagramCredentials
  | WebsiteCredentials;

export type WorkspaceIntegrationRow = {
  id: string;
  workspace_id: string;
  channel: IntegrationChannel;
  credentials: IntegrationCredentials;
  is_connected: boolean;
  connected_at: string | null;
  created_at: string;
  updated_at: string;
};

export type OutboundChannelCredentials = {
  phoneNumberId?: string;
  accessToken?: string;
};

const SECRET_FIELDS = new Set([
  'accessToken',
  'pageAccessToken',
  'appSecret',
  'webhookVerifyToken',
]);

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(value.length - 4, 12))}${value.slice(-4)}`;
}

export function maskCredentials(
  credentials: Record<string, unknown>,
): Record<string, unknown> {
  const masked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(credentials)) {
    if (typeof value === 'string' && SECRET_FIELDS.has(key)) {
      masked[key] = maskSecret(value);
    } else {
      masked[key] = value;
    }
  }
  return masked;
}

export function isMaskedSecret(value: unknown): boolean {
  return typeof value === 'string' && value.includes('•');
}

export function mergeCredentials(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...existing };
  for (const [key, value] of Object.entries(incoming)) {
    if (value === undefined || value === null || value === '') continue;
    if (isMaskedSecret(value) && typeof existing[key] === 'string') continue;
    merged[key] = value;
  }
  return merged;
}
