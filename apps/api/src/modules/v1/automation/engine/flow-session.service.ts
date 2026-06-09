import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../config/supabase.service';
import { FlowSessionRecord } from '../domain/flow.types';

@Injectable()
export class FlowSessionService {
  constructor(private readonly supabase: SupabaseService) {}

  private get db() {
    return this.supabase.client;
  }

  async findActive(conversationId: string): Promise<FlowSessionRecord | null> {
    const { data, error } = await this.db
      .from('flow_sessions')
      .select('*')
      .eq('conversation_id', conversationId)
      .eq('status', 'active')
      .maybeSingle();

    if (error) throw error;
    return data ? this.format(data) : null;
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
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create flow session');
    return this.format(data);
  }

  async update(
    sessionId: string,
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
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', sessionId)
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to update flow session');
    return this.format(data);
  }

  async complete(
    sessionId: string,
    status: 'completed' | 'abandoned' | 'handed_off' = 'completed',
  ) {
    return this.update(sessionId, { status, awaiting_input: false });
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
    };
  }
}
