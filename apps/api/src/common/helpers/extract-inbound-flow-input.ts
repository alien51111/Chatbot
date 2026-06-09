export type InboundFlowInputExtract = {
  text: string;
  buttonId?: string;
  choiceId?: string;
};

/**
 * Derive flow-engine input from a persisted message row.
 * Reads interactive reply ids from metadata.raw (webhook payload).
 */
export function extractInboundFlowInput(params: {
  body?: string | null;
  metadata?: Record<string, unknown> | null;
  channel?: string | null;
}): InboundFlowInputExtract {
  const body = String(params.body ?? '').trim();
  const raw = params.metadata?.raw;
  if (!raw || typeof raw !== 'object') {
    return { text: body };
  }

  const channel = String(params.channel ?? '').toLowerCase();

  if (channel === 'whatsapp') {
    return extractWhatsAppFlowInput(raw as Record<string, unknown>, body);
  }

  return extractMetaMessagingFlowInput(raw as Record<string, unknown>, body);
}

function extractWhatsAppFlowInput(
  message: Record<string, unknown>,
  body: string,
): InboundFlowInputExtract {
  if (message.type !== 'interactive') {
    return { text: body };
  }

  const interactive = message.interactive as Record<string, unknown> | undefined;
  const buttonReply = interactive?.button_reply as { id?: string; title?: string } | undefined;
  if (buttonReply?.id) {
    return {
      text: body || String(buttonReply.title ?? '').trim(),
      buttonId: String(buttonReply.id),
    };
  }

  const listReply = interactive?.list_reply as { id?: string; title?: string } | undefined;
  if (listReply?.id) {
    return {
      text: body || String(listReply.title ?? '').trim(),
      choiceId: String(listReply.id),
    };
  }

  return { text: body };
}

function extractMetaMessagingFlowInput(
  messaging: Record<string, unknown>,
  body: string,
): InboundFlowInputExtract {
  const postback = messaging.postback as { payload?: string; title?: string } | undefined;
  if (postback?.payload) {
    return {
      text: body || String(postback.title ?? '').trim(),
      buttonId: String(postback.payload),
    };
  }

  const message = messaging.message as
    | { text?: string; quick_reply?: { payload?: string } }
    | undefined;
  const quickPayload = message?.quick_reply?.payload;
  if (quickPayload) {
    return {
      text: body || String(message?.text ?? '').trim(),
      buttonId: String(quickPayload),
    };
  }

  return { text: body };
}
