import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class SocketEventsService {
  private server: Server | null = null;

  setServer(server: Server): void {
    this.server = server;
  }

  conversationRoom(conversationId: string): string {
    return `conversation:${conversationId}`;
  }

  agentRoom(agentId: string): string {
    return `agent:${agentId}`;
  }

  companyRoom(companyId: string): string {
    return `company:${companyId}`;
  }

  emitToConversation(
    conversationId: string,
    event: string,
    payload: unknown,
  ): boolean {
    if (!this.server) return false;
    this.server.to(this.conversationRoom(conversationId)).emit(event, payload);
    return true;
  }

  emitToAgent(agentId: string, event: string, payload: unknown): boolean {
    if (!this.server) return false;
    this.server.to(this.agentRoom(agentId)).emit(event, payload);
    return true;
  }

  emitToCompany(companyId: string, event: string, payload: unknown): boolean {
    if (!this.server) return false;
    this.server.to(this.companyRoom(companyId)).emit(event, payload);
    return true;
  }

  async joinAgentToConversation(
    agentId: string,
    conversationId: string,
  ): Promise<void> {
    if (!this.server) return;
    await this.server.in(this.agentRoom(agentId)).socketsJoin(this.conversationRoom(conversationId));
  }
}
