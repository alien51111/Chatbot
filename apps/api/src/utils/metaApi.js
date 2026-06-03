/**
 * Meta Graph API helpers (WhatsApp Cloud API + Messenger/Instagram).
 *
 * Every function takes a single options object (named parameters) instead
 * of positional arguments to prevent swapped-args bugs at runtime.
 */

const META_API_VERSION = process.env.META_API_VERSION ?? 'v21.0';
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

const { phoneVariants, isRecipientNotAllowedError, sanitizePhoneForMeta } = require('./phoneUtils');

async function throwMetaError(response, fallback) {
  let message = fallback;
  try {
    const data = await response.json();
    if (data.error?.message) message = data.error.message;
  } catch {
    // response body wasn't JSON — keep the fallback
  }
  throw new Error(message);
}

async function parseJsonResponse(response) {
  if (!response.ok) {
    await throwMetaError(response, `Meta API error: ${response.status}`);
  }
  return response.json();
}

/**
 * Verify a Meta phone number ID by fetching its public metadata.
 */
async function verifyPhoneNumber({ phoneNumberId, accessToken }) {
  const url = `${META_API_BASE}/${phoneNumberId}?fields=id,display_phone_number,verified_name,quality_rating`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return parseJsonResponse(response);
}

/**
 * Send a free-form WhatsApp text message.
 */
async function sendTextMessage({ phoneNumberId, accessToken, to, text }) {
  const url = `${META_API_BASE}/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: sanitizePhoneForMeta(to),
      type: 'text',
      text: { body: text },
    }),
  });

  const data = await parseJsonResponse(response);
  return { messageId: data.messages[0].id };
}

/**
 * Send a WhatsApp text message, retrying with phone variants on sandbox
 * "recipient not in allowed list" errors (Meta error #131030).
 */
async function sendTextMessageWithVariants({ phoneNumberId, accessToken, to, text }) {
  const sanitized = sanitizePhoneForMeta(to);
  const variants = phoneVariants(sanitized);
  let lastError = null;

  for (const recipient of variants) {
    try {
      return await sendTextMessage({ phoneNumberId, accessToken, to: recipient, text });
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      if (!isRecipientNotAllowedError(message)) {
        throw error;
      }
    }
  }

  throw lastError ?? new Error('Failed to send WhatsApp message');
}

/**
 * Send a pre-approved WhatsApp message template.
 */
async function sendTemplateMessage({
  phoneNumberId,
  accessToken,
  to,
  templateName,
  language = 'en_US',
  params,
}) {
  const url = `${META_API_BASE}/${phoneNumberId}/messages`;

  const template = {
    name: templateName,
    language: { code: language },
  };

  if (params && params.length > 0) {
    template.components = [
      {
        type: 'body',
        parameters: params.map((param) => ({ type: 'text', text: String(param) })),
      },
    ];
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: sanitizePhoneForMeta(to),
      type: 'template',
      template,
    }),
  });

  const data = await parseJsonResponse(response);
  return { messageId: data.messages[0].id };
}

/**
 * Send a Facebook Messenger or Instagram DM text message.
 * Both channels use POST /me/messages with the page/IG access token.
 */
async function sendMessengerTextMessage({ accessToken, recipientId, text }) {
  const response = await fetch(`${META_API_BASE}/me/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text },
    }),
  });

  const data = await parseJsonResponse(response);
  return { messageId: data.message_id };
}

/**
 * Resolve a media ID to Meta's short-lived CDN URL plus MIME type.
 */
async function getMediaUrl({ mediaId, accessToken }) {
  const response = await fetch(`${META_API_BASE}/${mediaId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await parseJsonResponse(response);
  if (!data.url) {
    throw new Error('Media URL not found in Meta response');
  }
  return { url: data.url, mimeType: data.mime_type || 'application/octet-stream' };
}

/**
 * Fetch binary bytes for a media URL obtained from getMediaUrl.
 */
async function downloadMedia({ downloadUrl, accessToken }) {
  const response = await fetch(downloadUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Media download failed: ${response.status}`);
  }
  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const buffer = Buffer.from(await response.arrayBuffer());
  return { buffer, contentType };
}

module.exports = {
  META_API_VERSION,
  META_API_BASE,
  verifyPhoneNumber,
  sendTextMessage,
  sendTextMessageWithVariants,
  sendTemplateMessage,
  sendMessengerTextMessage,
  getMediaUrl,
  downloadMedia,
};
