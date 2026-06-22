import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../../../../config/supabase.service';
import { SerializedFlowGraph } from '../domain/flow.types';
import {
  compareFlowPriority,
  triggerMatchesChannel,
} from '../domain/trigger-match';
import { FlowGraphBuilder } from '../builder/flow-graph.builder';
import { FlowEngineService } from './flow-engine.service';
import { FlowOutboundService } from './flow-outbound.service';
import { FlowSessionService } from './flow-session.service';
import { FlowSessionRecord } from '../domain/flow.types';

export type FlowRouterResult = {
  handled: boolean;
  skipAi?: boolean;
  sessionId?: string;
  completed?: boolean;
};

@Injectable()
export class FlowRouterService {
  private readonly logger = new Logger(FlowRouterService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly graphBuilder: FlowGraphBuilder,
    private readonly engine: FlowEngineService,
    private readonly sessions: FlowSessionService,
    private readonly outbound: FlowOutboundService,
  ) {}

  async handleInbound(params: {
    conversation: Record<string, unknown>;
    messageBody: string;
    buttonId?: string;
    choiceId?: string;
  }): Promise<FlowRouterResult> {
    const conversation = params.conversation;
    const conversationId = String(conversation.id);
    const companyId = conversation.company_id ? String(conversation.company_id) : null;

    if (!companyId) {
      return { handled: false };
    }

    const activeSession = await this.sessions.findActive(conversationId);

    if (activeSession) {
      return this.continueSession({
        session: activeSession,
        conversation,
        input: {
          text: params.messageBody,
          buttonId: params.buttonId,
          choiceId: params.choiceId,
        },
      });
    }

    const flowMatch = await this.findMatchingFlow(
      companyId,
      params.messageBody,
      String(conversation.channel ?? ''),
    );
    if (!flowMatch) {
      return { handled: false };
    }

    return this.startNewSession({
      conversation,
      companyId,
      flowRow: flowMatch.flow,
      versionRow: flowMatch.version,
    });
  }

  private async continueSession(params: {
    session: FlowSessionRecord;
    conversation: Record<string, unknown>;
    input: { text?: string; buttonId?: string; choiceId?: string };
  }): Promise<FlowRouterResult> {
    const conversationId = String(params.conversation.id);
    let session = params.session;

    for (let attempt = 0; attempt < 2; attempt++) {
      const outcome = await this.runContinueSessionAttempt({
        session,
        conversation: params.conversation,
        input: params.input,
      });

      if (outcome.kind === 'ok') {
        return outcome.result;
      }

      if (outcome.kind === 'defer') {
        const refetched = await this.sessions.findActive(conversationId);
        if (!refetched) {
          this.logger.warn(
            { conversationId, sessionId: session.id },
            'Flow session update conflict; no active session on retry — deferring to AI',
          );
          return { handled: false };
        }
        session = refetched;
        continue;
      }
    }

    this.logger.warn(
      { conversationId, sessionId: session.id },
      'Flow session update conflict after retry — deferring to AI',
    );
    return { handled: false };
  }

  private async runContinueSessionAttempt(params: {
    session: FlowSessionRecord;
    conversation: Record<string, unknown>;
    input: { text?: string; buttonId?: string; choiceId?: string };
  }): Promise<
    | { kind: 'ok'; result: FlowRouterResult }
    | { kind: 'defer' }
  > {
    const session = params.session;
    const graph = await this.loadExecutionGraph(session.flow_version_id);
    if (!graph) {
      await this.sessions.complete(session.id, session.version, 'abandoned');
      return { kind: 'ok', result: { handled: false } };
    }

    const result = await this.engine.processInput({
      graph,
      session,
      conversation: params.conversation,
      input: params.input,
    });

    if (result.deferToAi) {
      return { kind: 'defer' };
    }

    await this.outbound.deliver(params.conversation, result.messages, graph);

    if (result.handover) {
      return {
        kind: 'ok',
        result: {
          handled: true,
          skipAi: true,
          sessionId: session.id,
          completed: true,
        },
      };
    }

    if (result.completed) {
      await this.sessions.complete(session.id, session.version);
    }

    return {
      kind: 'ok',
      result: {
        handled: true,
        skipAi: true,
        sessionId: session.id,
        completed: result.completed,
      },
    };
  }

  private async startNewSession(params: {
    conversation: Record<string, unknown>;
    companyId: string;
    flowRow: Record<string, unknown>;
    versionRow: Record<string, unknown>;
  }): Promise<FlowRouterResult> {
    const graphPayload = params.versionRow.execution_graph as SerializedFlowGraph | null;
    if (!graphPayload?.nodes?.length) {
      return { handled: false };
    }

    const executionGraph = this.graphBuilder.build({
      ...graphPayload,
      flowId: String(params.flowRow.id),
      flowName: String(params.flowRow.name),
    });

    const session = await this.sessions.create({
      companyId: params.companyId,
      conversationId: String(params.conversation.id),
      flowId: String(params.flowRow.id),
      flowVersionId: String(params.versionRow.id),
      channel: String(params.conversation.channel),
      currentNodeId: executionGraph.triggerNodeId,
    });

    const result = await this.engine.start({
      graph: executionGraph,
      session,
      conversation: params.conversation,
    });

    if (result.deferToAi) {
      return { handled: false };
    }

    await this.outbound.deliver(params.conversation, result.messages, executionGraph);

    if (result.completed) {
      await this.sessions.complete(session.id, session.version);
    }

    return {
      handled: true,
      skipAi: true,
      sessionId: session.id,
      completed: result.completed,
    };
  }

  private async findMatchingFlow(
    companyId: string,
    messageBody: string,
    conversationChannel: string,
  ) {
    const normalized = messageBody.trim().toLowerCase();
    if (!normalized) return null;

    const { data: flows, error } = await this.supabase.client
      .from('automation_flows')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .not('published_version_id', 'is', null)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      this.logger.warn({ err: error.message }, 'Failed to query active flows');
      return null;
    }

    const matches: Array<{ flow: Record<string, unknown>; version: Record<string, unknown> }> =
      [];

    const flowList = flows ?? [];
    const publishedVersionIds = flowList
      .map((flow) => flow.published_version_id as string | null | undefined)
      .filter((id): id is string => Boolean(id));

    if (publishedVersionIds.length === 0) return null;

    const { data: versions, error: versionsError } = await this.supabase.client
      .from('automation_flow_versions')
      .select('*')
      .in('id', publishedVersionIds);

    if (versionsError) {
      this.logger.warn({ err: versionsError.message }, 'Failed to query published flow versions');
      return null;
    }

    const versionById = new Map(
      (versions ?? []).map((version) => [String(version.id), version]),
    );

    for (const flow of flowList) {
      if (!flow.published_version_id) continue;

      const version = versionById.get(String(flow.published_version_id));
      if (!version?.execution_graph) continue;

      const uiGraph = version.ui_graph as SerializedFlowGraph | undefined;
      const trigger = uiGraph?.nodes?.find((n) => n.type === 'trigger');
      if (!trigger) continue;

      const data = trigger.data ?? {};
      if (!triggerMatchesChannel(data.channels, conversationChannel)) continue;

      const clientMessage = String(data.clientMessage ?? '').trim().toLowerCase();
      const keywords = Array.isArray(data.keywords)
        ? data.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
        : [];

      const triggerType = String(data.triggerType ?? 'keyword');
      const keywordMatch =
        (clientMessage && normalized === clientMessage) ||
        keywords.some((k) => normalized.includes(k));

      if (triggerType === 'channel_open' || keywordMatch) {
        matches.push({ flow, version });
      }
    }

    if (matches.length === 0) return null;

    matches.sort((a, b) => compareFlowPriority(a.flow, b.flow));
    return matches[0] ?? null;
  }

  private async loadExecutionGraph(versionId: string) {
    const { data, error } = await this.supabase.client
      .from('automation_flow_versions')
      .select('execution_graph, flow_id')
      .eq('id', versionId)
      .single();

    if (error || !data?.execution_graph) return null;

    const payload = data.execution_graph as SerializedFlowGraph;
    return this.graphBuilder.build({
      ...payload,
      flowId: payload.flowId || String(data.flow_id),
    });
  }
}
