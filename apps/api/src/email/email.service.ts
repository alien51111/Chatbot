import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

type SendEmailParams = {
  to: string;
  subject: string;
  html: string;
};

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
  }

  private get fromAddress(): string {
    return this.config.get<string>('RESEND_FROM_EMAIL') ?? 'Vitas <onboarding@resend.dev>';
  }

  private get frontendUrl(): string {
    return (
      this.config.get<string>('FRONTEND_URL') ??
      this.config.get<string>('CORS_ORIGIN')?.split(',')[0]?.trim() ??
      'http://localhost:3000'
    );
  }

  /** Whether email delivery is configured (RESEND_API_KEY present). */
  isConfigured(): boolean {
    return this.resend !== null;
  }

  /** @returns true if the email was dispatched, false if email is not configured. */
  async sendInviteEmail(params: {
    to: string;
    token: string;
    fullName: string;
  }): Promise<boolean> {
    const inviteUrl = `${this.frontendUrl}/set-password?token=${params.token}`;
    const html = this.buildInviteHtml(params.fullName, inviteUrl);
    return this.send({
      to: params.to,
      subject: "You've been invited to join Vitas",
      html,
    });
  }

  /** @returns true if the email was dispatched, false if email is not configured. */
  async sendPasswordResetEmail(params: { to: string; token: string }): Promise<boolean> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${params.token}`;
    const html = this.buildResetHtml(resetUrl);
    return this.send({
      to: params.to,
      subject: 'Reset your Vitas password',
      html,
    });
  }

  /**
   * @returns true if dispatched, false if email is not configured.
   * Real provider errors still throw so callers can react.
   */
  private async send(params: SendEmailParams): Promise<boolean> {
    if (!this.resend) {
      this.logger.warn(
        { to: params.to, subject: params.subject },
        'RESEND_API_KEY not set — email not sent',
      );
      return false;
    }

    const { error } = await this.resend.emails.send({
      from: this.fromAddress,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });

    if (error) {
      this.logger.error({ err: error.message, to: params.to }, 'Failed to send email');
      throw new Error(error.message);
    }

    return true;
  }

  private buildInviteHtml(fullName: string, inviteUrl: string): string {
    return `
      <div style="font-family: Verdana, Geneva, sans-serif; background:#0D1B14; color:#ffffff; padding:32px;">
        <div style="max-width:520px;margin:0 auto;background:#132820;border-radius:16px;padding:32px;border:1px solid #1e3a2f;">
          <h1 style="color:#C2CD23;margin:0 0 16px;font-size:22px;">Welcome to Vitas</h1>
          <p style="color:#d4d4d8;line-height:1.6;margin:0 0 24px;">
            Hi ${fullName}, you've been invited to join the Vitas workspace.
            Click the button below to set your password and activate your account.
          </p>
          <a href="${inviteUrl}" style="display:inline-block;background:#C2CD23;color:#0D1B14;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px;">
            Set your password
          </a>
          <p style="color:#71717a;font-size:12px;margin:24px 0 0;line-height:1.5;">
            This link expires in 48 hours. If you didn't expect this invite, you can ignore this email.
          </p>
        </div>
      </div>
    `;
  }

  private buildResetHtml(resetUrl: string): string {
    return `
      <div style="font-family: Verdana, Geneva, sans-serif; background:#0D1B14; color:#ffffff; padding:32px;">
        <div style="max-width:520px;margin:0 auto;background:#132820;border-radius:16px;padding:32px;border:1px solid #1e3a2f;">
          <h1 style="color:#C2CD23;margin:0 0 16px;font-size:22px;">Reset your password</h1>
          <p style="color:#d4d4d8;line-height:1.6;margin:0 0 24px;">
            We received a request to reset your Vitas password. Click the button below to choose a new one.
          </p>
          <a href="${resetUrl}" style="display:inline-block;background:#C2CD23;color:#0D1B14;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px;">
            Reset password
          </a>
          <p style="color:#71717a;font-size:12px;margin:24px 0 0;line-height:1.5;">
            This link expires in 48 hours. If you didn't request a reset, you can safely ignore this email.
          </p>
        </div>
      </div>
    `;
  }
}
