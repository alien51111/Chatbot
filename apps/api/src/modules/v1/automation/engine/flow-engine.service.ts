import { Injectable } from '@nestjs/common';
import {
  questionFreeTextAnswerKey,
  questionMcAnswerKey,
  questionYesNoAnswerKey,
} from '../domain/answer-keys';
import {
  freeTextValidationMessage,
  isValidFreeTextAnswer,
} from '../domain/free-text-validation';
import {
  ClientMessage,
  ExecutionGraph,
  ExecutionNode,
  FlowEngineResult,
  FlowSessionRecord,
  InboundFlowInput,
} from '../domain/flow.types';
import { edgeKey } from '../domain/node-visibility';
import { ChatPresenterService } from '../presentation/chat-presenter.service';
import { ConditionEvaluatorService } from './condition-evaluator.service';
import { FlowSessionService } from './flow-session.service';
import { QualificationWriterService } from '../qualifications/qualification-writer.service';
import { ConversationsService } from '../../../../conversations/conversations.service';

const MAX_VISITS_PER_NODE = 50;

type EngineContext = {
  graph: ExecutionGraph;
  session: FlowSessionRecord;
  conversation: Record<string, unknown>;
  persist?: boolean;
};

@Injectable()
export class FlowEngineService {
  constructor(
    private readonly presenter: ChatPresenterService,
    private readonly conditions: ConditionEvaluatorService,
    private readonly sessions: FlowSessionService,
    private readonly qualifications: QualificationWriterService,
    private readonly conversations: ConversationsService,
  ) {}

  async start(params: {
    graph: ExecutionGraph;
    session: FlowSessionRecord;
    conversation: Record<string, unknown>;
    persist?: boolean;
  }): Promise<FlowEngineResult> {
    const messages: ClientMessage[] = [];

    if (params.graph.greeting?.enabled && params.graph.greeting.text?.trim()) {
      messages.push({
        body: params.graph.greeting.text.trim(),
        platformPayload: {
          whatsapp: { type: 'text', body: params.graph.greeting.text.trim() },
          messenger: { type: 'text', text: params.graph.greeting.text.trim() },
          instagram: { type: 'text', text: params.graph.greeting.text.trim() },
        },
      });
    }

    const firstNode = this.resolveNext(params.graph, params.graph.triggerNodeId, 'out');
    const result = await this.advance(
      {
        graph: params.graph,
        session: params.session,
        conversation: params.conversation,
        persist: params.persist ?? true,
      },
      firstNode,
      messages,
    );

    return {
      sessionId: params.session.id,
      completed: result.completed,
      messages: result.messages,
    };
  }

  async processInput(params: {
    graph: ExecutionGraph;
    session: FlowSessionRecord;
    conversation: Record<string, unknown>;
    input: InboundFlowInput;
    persist?: boolean;
  }): Promise<FlowEngineResult> {
    const { session, graph } = params;
    const messages: ClientMessage[] = [];

    if (!session.awaiting_input) {
      return { sessionId: session.id, completed: false, messages };
    }

    const node = graph.nodes[session.current_node_id];
    if (!node) {
      await this.completeSession(params, session.id);
      return { sessionId: session.id, completed: true, messages };
    }

    const rejection = this.rejectInvalidFreeText(node, params.input, session.channel);
    if (rejection) {
      messages.push(...rejection);
      return { sessionId: session.id, completed: false, messages };
    }

    const { answers, nextNodeId } = this.captureAnswer(
      graph,
      node,
      session.answers,
      params.input,
    );
    session.answers = answers;
    session.awaiting_input = false;

    const result = await this.advance(
      {
        graph,
        session,
        conversation: params.conversation,
        persist: params.persist ?? true,
      },
      nextNodeId,
      messages,
    );

    return {
      sessionId: session.id,
      completed: result.completed,
      messages: result.messages,
    };
  }

  simulateStep(params: {
    graph: ExecutionGraph;
    session: FlowSessionRecord;
    input?: InboundFlowInput;
  }): FlowEngineResult {
    const conversation = { channel: params.session.channel };
    const messages: ClientMessage[] = [];

    if (params.input && params.session.awaiting_input) {
      const node = params.graph.nodes[params.session.current_node_id];
      if (node) {
        const rejection = this.rejectInvalidFreeText(
          node,
          params.input,
          params.session.channel,
        );
        if (rejection) {
          return {
            sessionId: params.session.id,
            completed: false,
            messages: rejection,
          };
        }

        const { answers, nextNodeId } = this.captureAnswer(
          params.graph,
          node,
          params.session.answers,
          params.input,
        );
        params.session.answers = answers;
        params.session.awaiting_input = false;

        const result = this.runAdvanceLoop(
          { graph: params.graph, session: params.session, conversation, persist: false },
          nextNodeId,
          messages,
        );
        return {
          sessionId: params.session.id,
          completed: result.completed,
          messages: result.messages,
        };
      }
    }

    if (!params.session.current_node_id || params.session.current_node_id === params.graph.triggerNodeId) {
      if (params.graph.greeting?.enabled && params.graph.greeting.text?.trim()) {
        messages.push({
          body: params.graph.greeting.text.trim(),
          platformPayload: {
            whatsapp: { type: 'text', body: params.graph.greeting.text.trim() },
            messenger: { type: 'text', text: params.graph.greeting.text.trim() },
            instagram: { type: 'text', text: params.graph.greeting.text.trim() },
          },
        });
      }
      const first = this.resolveNext(params.graph, params.graph.triggerNodeId, 'out');
      const result = this.runAdvanceLoop(
        { graph: params.graph, session: params.session, conversation, persist: false },
        first,
        messages,
      );
      return {
        sessionId: params.session.id,
        completed: result.completed,
        messages: result.messages,
      };
    }

    return { sessionId: params.session.id, completed: false, messages };
  }

  private async advance(
    ctx: EngineContext,
    startNodeId: string | null,
    seedMessages: ClientMessage[],
  ): Promise<{ messages: ClientMessage[]; completed: boolean }> {
    const result = await this.advanceLoop(ctx, startNodeId, seedMessages);

    if (ctx.persist !== false) {
      await this.sessions.update(ctx.session.id, {
        current_node_id: ctx.session.current_node_id,
        answers: ctx.session.answers,
        awaiting_input: ctx.session.awaiting_input,
        visit_counts: ctx.session.visit_counts,
        status: ctx.session.status,
      });
    }

    return result;
  }

  private advanceLoop(
    ctx: EngineContext,
    startNodeId: string | null,
    seedMessages: ClientMessage[],
  ): { messages: ClientMessage[]; completed: boolean } {
    return this.runAdvanceLoop(ctx, startNodeId, seedMessages);
  }

  private runAdvanceLoop(
    ctx: EngineContext,
    startNodeId: string | null,
    seedMessages: ClientMessage[],
  ): { messages: ClientMessage[]; completed: boolean } {
    const messages = [...seedMessages];
    let nodeId = startNodeId;
    let completed = false;

    while (nodeId) {
      const node = ctx.graph.nodes[nodeId];
      if (!node) break;

      const visits = (ctx.session.visit_counts[nodeId] ?? 0) + 1;
      ctx.session.visit_counts = { ...ctx.session.visit_counts, [nodeId]: visits };
      if (visits > MAX_VISITS_PER_NODE) {
        ctx.session.status = 'abandoned';
        completed = true;
        break;
      }

      switch (node.type) {
        case 'trigger':
          nodeId = this.resolveNext(ctx.graph, nodeId, 'out');
          continue;

        case 'sendMessage':
          messages.push(this.renderNode(node, ctx.session.channel));
          nodeId = this.resolveNext(ctx.graph, nodeId, 'out');
          continue;

        case 'questionYesNo':
        case 'questionFreeText':
        case 'questionMultipleChoice':
          messages.push(this.renderNode(node, ctx.session.channel));
          ctx.session.current_node_id = nodeId;
          ctx.session.awaiting_input = true;
          return { messages, completed: false };

        case 'condition': {
          const handle = this.conditions.evaluate(node.data, ctx.session.answers);
          nodeId = this.resolveNext(ctx.graph, nodeId, handle);
          continue;
        }

        case 'endQualified':
          messages.push(...this.buildEndMessages(node));
          if (ctx.persist !== false) {
            ctx.session.status = 'completed';
            ctx.session.awaiting_input = false;
            void this.persistQualification(ctx, true, node);
          }
          completed = true;
          nodeId = null;
          break;

        case 'endNotQualified':
          messages.push(...this.buildEndMessages(node));
          if (ctx.persist !== false) {
            ctx.session.status = 'completed';
            ctx.session.awaiting_input = false;
            void this.persistQualification(ctx, false, node);
          }
          completed = true;
          nodeId = null;
          break;

        case 'end':
          messages.push(...this.buildEndMessages(node));
          if (ctx.persist !== false) {
            ctx.session.status = 'completed';
            ctx.session.awaiting_input = false;
          }
          completed = true;
          nodeId = null;
          break;

        default:
          nodeId = this.resolveNext(ctx.graph, nodeId, 'out');
      }
    }

    if (completed && ctx.session.status === 'active') {
      ctx.session.status = 'completed';
      ctx.session.awaiting_input = false;
    }

    return { messages, completed };
  }

  private buildEndMessages(node: ExecutionNode): ClientMessage[] {
    const endMessage = String(node.data.message ?? '').trim();
    if (!endMessage) return [];

    return [
      {
        body: endMessage,
        platformPayload: {
          whatsapp: { type: 'text', body: endMessage },
          messenger: { type: 'text', text: endMessage },
          instagram: { type: 'text', text: endMessage },
        },
      },
    ];
  }

  private persistQualification(
    ctx: EngineContext,
    qualified: boolean,
    node: ExecutionNode,
  ): void {
    void this.qualifications
      .submitFromGraph({
        companyId: ctx.session.company_id,
        conversationId: ctx.session.conversation_id,
        flowId: ctx.session.flow_id,
        flowSessionId: ctx.session.id,
        flowVersionId: ctx.session.flow_version_id,
        channel: ctx.session.channel,
        qualified,
        answers: ctx.session.answers,
        graph: ctx.graph,
        branchChosen: null,
        transferredToSupport: false,
        endMessage: String(node.data.message ?? '').trim() || null,
        fullName: String(ctx.conversation.customer_name ?? ''),
        phone: String(ctx.conversation.customer_ref ?? ''),
      })
      .catch(() => undefined);
  }

  private rejectInvalidFreeText(
    node: ExecutionNode,
    input: InboundFlowInput,
    channel: string,
  ): ClientMessage[] | null {
    if (node.type !== 'questionFreeText') return null;

    const text = (input.text ?? '').trim();
    const validationType = String(node.data.validationType ?? 'none');
    if (isValidFreeTextAnswer(text, validationType)) return null;

    return [
      this.buildTextMessage(freeTextValidationMessage(validationType), channel),
      this.renderNode(node, channel),
    ];
  }

  private buildTextMessage(body: string, channel: string): ClientMessage {
    const trimmed = body.trim();
    return {
      body: trimmed,
      platformPayload: {
        whatsapp: { type: 'text', body: trimmed },
        messenger: { type: 'text', text: trimmed },
        instagram: { type: 'text', text: trimmed },
      },
    };
  }

  private captureAnswer(
    graph: ExecutionGraph,
    node: ExecutionNode,
    answers: Record<string, unknown>,
    input: InboundFlowInput,
  ): { answers: Record<string, unknown>; nextNodeId: string | null } {
    const nextAnswers = { ...answers };

    switch (node.type) {
      case 'questionYesNo': {
        const yes = this.parseYesNo(input);
        nextAnswers[questionYesNoAnswerKey(node.data)] = yes;
        const branchNode = this.resolveNext(graph, node.id, yes ? 'yes' : 'no');
        const continueNode = this.resolveNext(graph, node.id, 'continue');
        return { answers: nextAnswers, nextNodeId: branchNode ?? continueNode };
      }
      case 'questionFreeText': {
        const text = (input.text ?? '').trim();
        nextAnswers[questionFreeTextAnswerKey(node.data)] = text;
        return {
          answers: nextAnswers,
          nextNodeId: this.resolveNext(graph, node.id, 'out'),
        };
      }
      case 'questionMultipleChoice': {
        const choice = this.resolveChoice(node, input);
        nextAnswers[questionMcAnswerKey(node.data)] = choice.label;
        const choices = Array.isArray(node.data.choices) ? node.data.choices : [];
        const index = choices.findIndex(
          (c: { label?: string; value?: string }) =>
            c.label === choice.label || c.value === choice.value,
        );
        const handle = index >= 0 ? `choice-${index}` : 'choice-0';
        return {
          answers: nextAnswers,
          nextNodeId: this.resolveNext(graph, node.id, handle),
        };
      }
      default:
        return { answers: nextAnswers, nextNodeId: null };
    }
  }

  private parseYesNo(input: InboundFlowInput): boolean {
    if (input.buttonId === 'yes') return true;
    if (input.buttonId === 'no') return false;
    const text = (input.text ?? '').trim().toLowerCase();
    if (['yes', 'y', 'نعم', 'aye', 'yeah'].includes(text)) return true;
    if (['no', 'n', 'لا', 'nope'].includes(text)) return false;
    return false;
  }

  private resolveChoice(
    node: ExecutionNode,
    input: InboundFlowInput,
  ): { label: string; value: string } {
    const choices = (Array.isArray(node.data.choices) ? node.data.choices : []) as {
      label?: string;
      value?: string;
    }[];

    const id = input.choiceId ?? input.buttonId;
    if (id) {
      const byValue = choices.find((c) => c.value === id);
      if (byValue) {
        return { label: byValue.label ?? id, value: byValue.value ?? id };
      }
      const indexMatch = id.match(/^choice_(\d+)$/);
      if (indexMatch) {
        const idx = Number(indexMatch[1]);
        const c = choices[idx];
        if (c) return { label: c.label ?? id, value: c.value ?? id };
      }
    }

    const text = (input.text ?? '').trim();
    const byLabel = choices.find((c) => c.label?.trim() === text);
    if (byLabel) {
      return { label: byLabel.label ?? text, value: byLabel.value ?? text };
    }

    return { label: text || 'Unknown', value: text || 'unknown' };
  }

  private renderNode(node: ExecutionNode, channel: string): ClientMessage {
    const fallback = String(node.data.message ?? node.data.questionText ?? '').trim();
    return this.presenter.toClientMessage(node.platformPayload, channel, fallback);
  }

  private resolveNext(graph: ExecutionGraph, nodeId: string, handle: string): string | null {
    return graph.edges[edgeKey(nodeId, handle)] ?? null;
  }

  private async completeSession(ctx: EngineContext, sessionId: string) {
    if (ctx.persist !== false) {
      await this.sessions.complete(sessionId);
    }
    ctx.session.status = 'completed';
  }
}
