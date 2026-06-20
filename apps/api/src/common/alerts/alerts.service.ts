import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const DEFAULT_RATE_LIMIT_MS = 10 * 60 * 1000;

/**
 * Low-effort failure alerting via an optional Slack incoming webhook.
 *
 * No-op when SLACK_ALERTS_WEBHOOK_URL is unset. Alerts are rate-limited per
 * (source, conversation) key so a sustained outage doesn't spam the channel.
 * This is intentionally a stopgap until a proper APM/Sentry integration lands.
 */
@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);
  private readonly webhookUrl?: string;
  private readonly lastAlertAt = new Map<string, number>();
  private readonly rateLimitMs = DEFAULT_RATE_LIMIT_MS;

  constructor(config: ConfigService) {
    this.webhookUrl =
      config.get<string>('SLACK_ALERTS_WEBHOOK_URL')?.trim() || undefined;
  }

  async notifyFailure(params: {
    source: string;
    conversationId?: string;
    detail: string;
  }): Promise<void> {
    if (!this.webhookUrl) return;

    const key = `${params.source}:${params.conversationId ?? 'global'}`;
    const now = Date.now();
    const last = this.lastAlertAt.get(key) ?? 0;
    if (now - last < this.rateLimitMs) return;
    this.lastAlertAt.set(key, now);

    const where = params.conversationId
      ? ` (conversation ${params.conversationId})`
      : '';
    const text = `:warning: *${params.source} failure*${where}\n${params.detail}`;

    try {
      await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to post Slack alert: ${message}`);
    }
  }
}
