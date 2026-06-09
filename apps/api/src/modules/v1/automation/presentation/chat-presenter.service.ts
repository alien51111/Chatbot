import { Injectable } from '@nestjs/common';
import { ClientMessage, PlatformPayload } from '../domain/flow.types';

type ChannelKey = 'whatsapp' | 'messenger' | 'instagram';

@Injectable()
export class ChatPresenterService {
  toClientMessage(
    platformPayload: PlatformPayload,
    channel: string,
    fallbackText = '',
  ): ClientMessage {
    const body = this.extractBody(platformPayload, channel) || fallbackText;
    return { body, platformPayload };
  }

  extractBody(platformPayload: PlatformPayload, channel: string): string {
    const key = this.resolveChannelKey(channel);
    const payload = platformPayload[key] ?? platformPayload.whatsapp ?? platformPayload.messenger;

    if (!payload) return '';

    if ('body' in payload && typeof payload.body === 'string') {
      return payload.body.trim();
    }
    if ('text' in payload && typeof payload.text === 'string') {
      return payload.text.trim();
    }

    return '';
  }

  buildBranchContactMessage(
    branchOptions: { branchName?: string; whatsappNumber?: string }[],
  ): string {
    const branches = (branchOptions ?? []).filter(
      (b) => b.branchName?.trim() || b.whatsappNumber?.trim(),
    );
    if (branches.length === 0) return '';

    const lines = branches.map((b) => {
      const name = b.branchName?.trim() || 'Branch';
      const phone = b.whatsappNumber?.trim();
      return phone ? `${name}: ${phone}` : name;
    });

    return `Thank you! Please contact your nearest branch:\n${lines.join('\n')}`;
  }

  private resolveChannelKey(channel: string): ChannelKey {
    const normalized = channel.toLowerCase();
    if (normalized === 'whatsapp') return 'whatsapp';
    if (normalized === 'instagram') return 'instagram';
    return 'messenger';
  }
}
