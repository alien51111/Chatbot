import { Logger } from '@nestjs/common';

const logger = new Logger('normalize-message');

export interface NormalizedMessage {
  metaMessageId: string;
  senderPhone: string;
  senderName: string | null;
  messageType: string;
  content: string | null;
  mediaUrl: string | null;
  timestamp: string;
  rawPayload: Record<string, unknown>;
}

/** Trim text content at ingest so DB-stored body is clean. Null stays null. */
function normalizeText(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

/**
 * Parse a Meta-supplied timestamp into an ISO string without throwing.
 * Missing/non-numeric timestamps fall back to "now" so a malformed payload
 * never 500s the webhook (which would make Meta mark the endpoint unhealthy).
 *
 * @param raw          the raw timestamp value from the payload
 * @param multiplier   1000 for WhatsApp (seconds → ms), 1 for Meta (already ms)
 * @param rawPayload   payload for diagnostic logging on fallback
 */
function parseTimestamp(
  raw: unknown,
  multiplier: number,
  rawPayload: unknown,
): string {
  const numeric = Number(raw) * multiplier;
  if (raw !== null && raw !== undefined && Number.isFinite(numeric)) {
    const date = new Date(numeric);
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString();
    }
  }

  const snippet = JSON.stringify(rawPayload ?? {}).slice(0, 500);
  logger.warn(
    `Malformed or missing timestamp on inbound payload; falling back to now. raw=${String(
      raw,
    )} payload=${snippet}`,
  );
  return new Date().toISOString();
}

export function normalizeWhatsAppMessage(
  message: Record<string, any>,
  contact?: Record<string, any>,
): NormalizedMessage {
  const type = message.type ?? 'text';
  let content: string | null = null;
  let mediaUrl: string | null = null;

  switch (type) {
    case 'text':
      content = normalizeText(message.text?.body);
      break;
    case 'image':
    case 'video':
    case 'audio':
    case 'document':
    case 'sticker':
      mediaUrl = message[type]?.id ?? null;
      content = normalizeText(message[type]?.caption);
      break;
    case 'location':
      content = JSON.stringify(message.location ?? {});
      break;
    case 'contacts':
      content = JSON.stringify(message.contacts ?? []);
      break;
    case 'interactive':
      content =
        message.interactive?.button_reply?.title ??
        message.interactive?.list_reply?.title ??
        JSON.stringify(message.interactive ?? {});
      break;
    default:
      content = JSON.stringify(message);
  }

  return {
    metaMessageId: message.id,
    senderPhone: message.from,
    senderName: contact?.profile?.name ?? null,
    messageType: type,
    content,
    mediaUrl,
    timestamp: parseTimestamp(message.timestamp, 1000, message),
    rawPayload: message,
  };
}

export function normalizeMetaMessage(
  messaging: Record<string, any>,
): NormalizedMessage | null {
  const message = messaging.message ?? messaging.postback;
  if (!message && !messaging.message) {
    return null;
  }

  const sender = messaging.sender ?? {};
  const msg = messaging.message ?? {
    mid: messaging.postback?.mid ?? messaging.timestamp,
    text: messaging.postback?.title,
  };

  return {
    metaMessageId: msg.mid ?? String(messaging.timestamp),
    senderPhone: sender.id,
    senderName: sender.name ?? null,
    messageType: msg.attachments?.length ? 'attachment' : 'text',
    content: normalizeText(msg.text),
    mediaUrl: msg.attachments?.[0]?.payload?.url ?? null,
    timestamp: parseTimestamp(messaging.timestamp, 1, messaging),
    rawPayload: messaging,
  };
}
