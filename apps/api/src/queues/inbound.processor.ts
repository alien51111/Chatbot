import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SupabaseService } from '../config/supabase.service';
import { QUEUE_NAMES, ROLES } from '../common/constants/roles';
import { SocketEventsService } from '../socket/socket-events.service';
import { FlowRouterService } from '../modules/v1/automation/engine/flow-router.service';
import { loadWorkspaceContext } from '../common/helpers/workspace-context';

@Processor(QUEUE_NAMES.INBOUND)
export class InboundProcessor extends WorkerHost {
  private readonly logger = new Logger(InboundProcessor.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
    private readonly config: ConfigService,
    private readonly flowRouter: FlowRouterService,
    @InjectQueue(QUEUE_NAMES.AI) private readonly aiQueue: Queue,
  ) {
    super();
  }

  async process(job: Job<{ messageId: string; customerName?: string }>) {
    const workersEnabled = this.config.get('WORKERS_ENABLED', 'true') !== 'false';
    if (!workersEnabled) {
      this.logger.warn('Workers disabled — skipping inbound job');
      return { skipped: true };
    }

    const { messageId } = job.data;
    const { data: messageRow, error } = await this.supabase.client
      .from('messages')
      .select('*, conversations(*)')
      .eq('id', messageId)
      .single();

    if (error || !messageRow) {
      throw new Error(`Inbound message not found: ${messageId}`);
    }

    if (messageRow.status !== 'raw' && messageRow.status !== 'processing') {
      return { skipped: true, reason: 'already_processed' };
    }

    await this.supabase.client
      .from('messages')
      .update({ status: 'processing' })
      .eq('id', messageId);

    const conversation = messageRow.conversations;
    if (!conversation) {
      throw new Error(`Conversation missing for message ${messageId}`);
    }

    if (job.data.customerName && !conversation.customer_name) {
      await this.supabase.client
        .from('conversations')
        .update({ customer_name: job.data.customerName })
        .eq('id', conversation.id);
    }

    let assignedAgent: Record<string, unknown> | null = null;
    const companyId = (conversation.company_id as string | null) ?? null;
    const workspace = await loadWorkspaceContext(this.supabase, companyId);
    const agentsAvailable = workspace?.isOpen ?? true;

    if (!conversation.assigned_agent_id && agentsAvailable) {
      assignedAgent = await this.autoAssignAgent(conversation.id);
    }

    const snippet = (messageRow.body ?? '').slice(0, 120);
    await this.supabase.client
      .from('conversations')
      .update({
        last_message_at: messageRow.received_at ?? messageRow.created_at,
        last_message_snippet: snippet,
        unread_count: (conversation.unread_count ?? 0) + 1,
      })
      .eq('id', conversation.id);

    const { data: processedMessage } = await this.supabase.client
      .from('messages')
      .update({ status: 'delivered' })
      .eq('id', messageId)
      .select('*')
      .single();

    const payload = {
      id: processedMessage?.id ?? messageId,
      conversationId: conversation.id,
      body: messageRow.body,
      senderType: messageRow.sender_type,
      contentType: messageRow.content_type,
      status: processedMessage?.status ?? 'delivered',
      createdAt: messageRow.created_at,
    };

    this.socketEvents.emitToConversation(conversation.id, 'message:new', payload);

    let flowHandled = false;
    if (messageRow.sender_type === 'customer') {
      try {
        const flowResult = await this.flowRouter.handleInbound({
          conversation,
          messageBody: messageRow.body ?? '',
        });
        flowHandled = flowResult.handled;
      } catch (flowError) {
        const message = flowError instanceof Error ? flowError.message : String(flowError);
        this.logger.warn({ conversationId: conversation.id, err: message }, 'Flow routing failed');
      }
    }

    if (assignedAgent) {
      await this.socketEvents.joinAgentToConversation(
        String(assignedAgent.id),
        conversation.id,
      );
      this.socketEvents.emitToConversation(conversation.id, 'conversation:assigned', {
        conversationId: conversation.id,
        agent: assignedAgent,
      });
    }

    if (!flowHandled) {
      await this.aiQueue.add('process', {
        conversationId: conversation.id,
        messageId,
      });
    }

    return { conversationId: conversation.id, messageId, flowHandled };
  }

  private async autoAssignAgent(conversationId: string) {
    const { data: agents } = await this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('role', ROLES.AGENT)
      .eq('is_active', true)
      .limit(20);

    if (!agents?.length) return null;

    const agent = agents[Math.floor(Math.random() * agents.length)];

    await this.supabase.client
      .from('assignments')
      .insert({
        conversation_id: conversationId,
        agent_id: agent.id,
        assignment_type: 'auto',
        is_active: true,
      });

    await this.supabase.client
      .from('conversations')
      .update({
        assigned_agent_id: agent.id,
        status: 'in_progress',
      })
      .eq('id', conversationId);

    return {
      id: agent.id,
      email: agent.email,
      fullName: agent.full_name,
      role: agent.role,
    };
  }
}
