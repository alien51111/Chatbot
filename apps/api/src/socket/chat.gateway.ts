import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { SupabaseService } from '../config/supabase.service';
import { ConversationAccessService } from '../common/services/conversation-access.service';
import { Profile } from '../common/types/profile.types';
import { SocketEventsService } from './socket-events.service';

interface AuthenticatedSocket extends Socket {
  profile?: Profile;
}

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
    private readonly socketEvents: SocketEventsService,
    private readonly access: ConversationAccessService,
  ) {}

  afterInit() {
    this.socketEvents.setServer(this.server);
    this.logger.log('Socket.IO gateway initialized');
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) {
        throw new UnauthorizedException('Missing token');
      }

      const { data, error } = await this.supabase.client.auth.getUser(token);
      if (error || !data.user) {
        throw new UnauthorizedException('Invalid token');
      }

      const { data: profile, error: profileError } = await this.supabase.client
        .from('profiles')
        .select('id, email, full_name, role, region, is_active, company_id')
        .eq('id', data.user.id)
        .single();

      if (profileError || !profile?.is_active) {
        throw new UnauthorizedException('Profile not found or inactive');
      }

      client.profile = profile as Profile;
      await client.join(this.socketEvents.agentRoom(profile.id));

      if (profile.company_id) {
        await client.join(this.socketEvents.companyRoom(profile.company_id));
      }

      const { data: assignments } = await this.supabase.client
        .from('assignments')
        .select('conversation_id')
        .eq('agent_id', profile.id)
        .eq('is_active', true);

      for (const row of assignments ?? []) {
        await client.join(this.socketEvents.conversationRoom(row.conversation_id));
      }

      const { data: assignedConversations } = await this.supabase.client
        .from('conversations')
        .select('id')
        .eq('assigned_agent_id', profile.id);

      for (const row of assignedConversations ?? []) {
        await client.join(this.socketEvents.conversationRoom(row.id));
      }

      this.logger.log(`Client connected: ${profile.email} (${profile.role})`);
    } catch (error) {
      this.logger.warn(`Socket connection rejected: ${String(error)}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    if (client.profile) {
      this.logger.log(`Client disconnected: ${client.profile.email}`);
    }
  }

  @SubscribeMessage('conversation:join')
  async joinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    if (!client.profile || !payload.conversationId) return { ok: false };
    await this.access.assertAccess(client.profile, payload.conversationId);
    await client.join(this.socketEvents.conversationRoom(payload.conversationId));
    return { ok: true, conversationId: payload.conversationId };
  }

  @SubscribeMessage('conversation:leave')
  async leaveConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    if (!payload.conversationId) return { ok: false };
    await client.leave(this.socketEvents.conversationRoom(payload.conversationId));
    return { ok: true };
  }

  @SubscribeMessage('typing:start')
  handleTypingStart(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    if (!payload.conversationId || !client.profile) return;
    client.to(this.socketEvents.conversationRoom(payload.conversationId)).emit('typing:start', {
      conversationId: payload.conversationId,
      agentId: client.profile.id,
    });
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    if (!payload.conversationId || !client.profile) return;
    client.to(this.socketEvents.conversationRoom(payload.conversationId)).emit('typing:stop', {
      conversationId: payload.conversationId,
      agentId: client.profile.id,
    });
  }
}
