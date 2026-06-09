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

export function normalizeWhatsAppMessage(
  message: Record<string, any>,
  contact?: Record<string, any>,
): NormalizedMessage {
  const type = message.type ?? 'text';
  let content: string | null = null;
  let mediaUrl: string | null = null;

  switch (type) {
    case 'text':
      content = message.text?.body ?? null;
      break;
    case 'image':
    case 'video':
    case 'audio':
    case 'document':
    case 'sticker':
      mediaUrl = message[type]?.id ?? null;
      content = message[type]?.caption ?? null;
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
    timestamp: new Date(Number(message.timestamp) * 1000).toISOString(),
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
    content: msg.text ?? null,
    mediaUrl: msg.attachments?.[0]?.payload?.url ?? null,
    timestamp: new Date(Number(messaging.timestamp)).toISOString(),
    rawPayload: messaging,
  };
}
