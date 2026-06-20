import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../config/supabase.service';
import { FlowSessionRecord } from '../domain/flow.types';

export class FlowSessionVersionConflictError extends Error {
  constructor(sessionId: string) {
    super(`Flow session version conflict: ${sessionId}`);
    this.name = 'FlowSessionVersionConflictError';
  }
}

@Injectable()
export class FlowSessionService {
  constructor(private readonly supabase: SupabaseService) {}

  private get db() {
    return this.supabase.client;
  }

  async findActive(conversationId: string): Promise<FlowSessionRecord | null> {
    await this.abandonExpiredSessions(conversationId);

    const now = new Date().toISOString();
    const { data, error } = await this.db
      .from('flow_sessions')
      .select('*')
      .eq('conversation_id', conversationId)
      .eq('status', 'active')
      .gt('expires_at', now)
      .maybeSingle();

    if (error) throw error;
    return data ? this.format(data) : null;
  }

  /** Marks expired active sessions as abandoned so reporting stays accurate. */
  private async abandonExpiredSessions(conversationId: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db
      .from('flow_sessions')
      .update({
        status: 'abandoned',
        awaiting_input: false,
        updated_at: now,
      })
      .eq('conversation_id', conversationId)
      .eq('status', 'active')
      .lt('expires_at', now);
  }

  async create(params: {
    companyId: string;
    conversationId: string;
    flowId: string;
    flowVersionId: string;
    channel: string;
    currentNodeId: string;
  }): Promise<FlowSessionRecord> {
    const { data, error } = await this.db
      .from('flow_sessions')
      .insert({
        company_id: params.companyId,
        conversation_id: params.conversationId,
        flow_id: params.flowId,
        flow_version_id: params.flowVersionId,
        channel: params.channel,
        current_node_id: params.currentNodeId,
        awaiting_input: false,
        status: 'active',
        version: 0,
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create flow session');
    return this.format(data);
  }

  async update(
    sessionId: string,
    expectedVersion: number,
    patch: Partial<{
      current_node_id: string;
      variables: Record<string, unknown>;
      answers: Record<string, unknown>;
      awaiting_input: boolean;
      status: FlowSessionRecord['status'];
      visit_counts: Record<string, number>;
    }>,
  ): Promise<FlowSessionRecord> {
    const { data, error } = await this.db
      .from('flow_sessions')
      .update({
        ...patch,
        version: expectedVersion + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId)
      .eq('version', expectedVersion)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new FlowSessionVersionConflictError(sessionId);
    }
    return this.format(data);
  }

  async complete(
    sessionId: string,
    expectedVersion: number,
    status: 'completed' | 'abandoned' | 'handed_off' = 'completed',
  ) {
    return this.update(sessionId, expectedVersion, { status, awaiting_input: false });
  }

  private format(row: Record<string, unknown>): FlowSessionRecord {
    return {
      id: String(row.id),
      company_id: String(row.company_id),
      conversation_id: String(row.conversation_id),
      flow_id: String(row.flow_id),
      flow_version_id: String(row.flow_version_id),
      channel: String(row.channel),
      current_node_id: String(row.current_node_id),
      variables: (row.variables as Record<string, unknown>) ?? {},
      answers: (row.answers as Record<string, unknown>) ?? {},
      awaiting_input: Boolean(row.awaiting_input),
      status: row.status as FlowSessionRecord['status'],
      visit_counts: (row.visit_counts as Record<string, number>) ?? {},
      version: Number(row.version ?? 0),
    };
  }
}
