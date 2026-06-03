const crypto = require('crypto');
const { logger } = require('./logger');

/**
 * Verify the HMAC-SHA256 signature Meta attaches to webhook POSTs.
 *
 * Meta signs the raw request body with your App Secret and sends the
 * result in the `x-hub-signature-256: sha256=<hex>` header.
 *
 * META_APP_SECRET is required — fail closed if missing.
 */
function verifyMetaWebhookSignature(rawBody, signatureHeader, appSecret) {
  const secret = appSecret ?? process.env.META_APP_SECRET;

  if (!secret) {
    logger.error(
      'META_APP_SECRET is not set — rejecting webhook. Configure Meta App Secret to enable verification.',
    );
    return false;
  }

  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  const received = Buffer.from(signatureHeader);
  const computed = Buffer.from(expected);

  if (received.length !== computed.length) {
    return false;
  }

  return crypto.timingSafeEqual(received, computed);
}

module.exports = {
  verifyMetaWebhookSignature,
};
