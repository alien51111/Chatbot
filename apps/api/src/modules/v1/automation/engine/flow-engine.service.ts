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
import { FlowSessionService, FlowSessionVersionConflictError } from './flow-session.service';
import { QualificationWriterService } from '../qualifications/qualification-writer.service';
import { ConversationsService } from '../../../../conversations/conversations.service';
import { HANDOFF_MESSAGE } from '../../../../queues/ai.processor';

const MAX_VISITS_PER_NODE = 50;
const YES_NO_CLARIFY_PREFIX =
  "Sorry, I didn't catch that — please reply Yes or No.";
const MAX_YES_NO_CLARIFICATION_ATTEMPTS = 2;
const MC_CLARIFY_PREFIX =
  "Sorry, I didn't catch that — please choose one of the options below.";
const MAX_MC_CLARIFICATION_ATTEMPTS = 2;

type YesNoParseResult = 'yes' | 'no' | 'unrecognized';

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
      deferToAi: result.deferToAi,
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

    if (node.type === 'questionYesNo') {
      const parsed = this.parseYesNo(params.input);
      if (parsed === 'unrecognized') {
        return this.handleUnrecognizedInput(
          params,
          node,
          messages,
          YES_NO_CLARIFY_PREFIX,
          MAX_YES_NO_CLARIFICATION_ATTEMPTS,
        );
      }
    }

    if (node.type === 'questionMultipleChoice' && !this.matchChoice(node, params.input)) {
      return this.handleUnrecognizedInput(
        params,
        node,
        messages,
        MC_CLARIFY_PREFIX,
        MAX_MC_CLARIFICATION_ATTEMPTS,
      );
    }

    const { answers, nextNodeId } = this.captureAnswer(
      graph,
      node,
      session.answers,
      params.input,
    );
    session.answers = answers;
    session.awaiting_input = false;
    if (node.type === 'questionYesNo' || node.type === 'questionMultipleChoice') {
      this.clearClarificationAttempts(session, node.id);
    }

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

    if (result.deferToAi) {
      return {
        sessionId: session.id,
        completed: false,
        messages: result.messages,
        deferToAi: true,
      };
    }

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

        if (node.type === 'questionYesNo') {
          const parsed = this.parseYesNo(params.input);
          if (parsed === 'unrecognized') {
            const clarificationMessages: ClientMessage[] = [
              this.buildTextMessage(YES_NO_CLARIFY_PREFIX, params.session.channel),
              this.renderNode(node, params.session.channel),
            ];
            return {
              sessionId: params.session.id,
              completed: false,
              messages: clarificationMessages,
            };
          }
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
  ): Promise<{ messages: ClientMessage[]; completed: boolean; deferToAi?: boolean }> {
    const result = this.advanceLoop(ctx, startNodeId, seedMessages);

    if (ctx.persist !== false) {
      try {
        const updated = await this.sessions.update(ctx.session.id, ctx.session.version, {
          current_node_id: ctx.session.current_node_id,
          answers: ctx.session.answers,
          awaiting_input: ctx.session.awaiting_input,
          visit_counts: ctx.session.visit_counts,
          status: ctx.session.status,
          variables: ctx.session.variables,
        });
        ctx.session.version = updated.version;
      } catch (error) {
        if (error instanceof FlowSessionVersionConflictError) {
          return { ...result, deferToAi: true };
        }
        throw error;
      }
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

  private async handleUnrecognizedInput(
    params: {
      graph: ExecutionGraph;
      session: FlowSessionRecord;
      conversation: Record<string, unknown>;
      persist?: boolean;
    },
    node: ExecutionNode,
    seedMessages: ClientMessage[],
    clarifyPrefix: string,
    maxAttempts: number,
  ): Promise<FlowEngineResult> {
    const { session } = params;
    const nodeId = session.current_node_id;
    const attempts = this.getClarificationAttempts(session, nodeId) + 1;
    this.setClarificationAttempts(session, nodeId, attempts);

    const messages = [...seedMessages];

    if (attempts >= maxAttempts) {
      const conversationId = String(params.conversation.id);
      await this.conversations.escalateToAwaitingSupport(conversationId);
      session.status = 'handed_off';
      session.awaiting_input = false;
      messages.push(this.buildTextMessage(HANDOFF_MESSAGE, session.channel));

      if (params.persist !== false) {
        try {
          const updated = await this.sessions.update(session.id, session.version, {
            status: session.status,
            awaiting_input: false,
            variables: session.variables,
          });
          session.version = updated.version;
        } catch (error) {
          if (error instanceof FlowSessionVersionConflictError) {
            return {
              sessionId: session.id,
              completed: false,
              messages,
              deferToAi: true,
            };
          }
          throw error;
        }
      }

      return {
        sessionId: session.id,
        completed: true,
        messages,
        handover: true,
      };
    }

    messages.push(this.buildTextMessage(clarifyPrefix, session.channel));
    messages.push(this.renderNode(node, session.channel));
    session.awaiting_input = true;

    if (params.persist !== false) {
      try {
        const updated = await this.sessions.update(session.id, session.version, {
          awaiting_input: true,
          variables: session.variables,
        });
        session.version = updated.version;
      } catch (error) {
        if (error instanceof FlowSessionVersionConflictError) {
          return {
            sessionId: session.id,
            completed: false,
            messages,
            deferToAi: true,
          };
        }
        throw error;
      }
    }

    return {
      sessionId: session.id,
      completed: false,
      messages,
    };
  }

  private getClarificationAttempts(session: FlowSessionRecord, nodeId: string): number {
    const raw = session.variables.clarificationAttempts;
    if (!raw || typeof raw !== 'object') return 0;
    const count = (raw as Record<string, unknown>)[nodeId];
    return typeof count === 'number' && Number.isFinite(count) ? count : 0;
  }

  private setClarificationAttempts(
    session: FlowSessionRecord,
    nodeId: string,
    count: number,
  ): void {
    const existing =
      session.variables.clarificationAttempts &&
      typeof session.variables.clarificationAttempts === 'object'
        ? { ...(session.variables.clarificationAttempts as Record<string, number>) }
        : {};
    existing[nodeId] = count;
    session.variables = { ...session.variables, clarificationAttempts: existing };
  }

  private clearClarificationAttempts(session: FlowSessionRecord, nodeId: string): void {
    const raw = session.variables.clarificationAttempts;
    if (!raw || typeof raw !== 'object') return;
    const existing = { ...(raw as Record<string, number>) };
    delete existing[nodeId];
    session.variables = { ...session.variables, clarificationAttempts: existing };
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
        const parsed = this.parseYesNo(input);
        const yes = parsed === 'yes';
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

  // Yes/No synonym lists are duplicated in flow-engine.service.ts and FlowTestPanel.tsx — worth centralizing later.
  private parseYesNo(input: InboundFlowInput): YesNoParseResult {
    if (input.buttonId === 'yes') return 'yes';
    if (input.buttonId === 'no') return 'no';
    const text = (input.text ?? '').trim().toLowerCase();
    if (['yes', 'y', 'نعم', 'aye', 'yeah', 'أيوه', 'إيه', 'ايه', 'تمام'].includes(text)) {
      return 'yes';
    }
    if (['no', 'n', 'لا', 'nope'].includes(text)) return 'no';
    return 'unrecognized';
  }

  private resolveChoice(
    node: ExecutionNode,
    input: InboundFlowInput,
  ): { label: string; value: string } {
    const match = this.matchChoice(node, input);
    if (match) return match;
    const text = (input.text ?? '').trim();
    return { label: text || 'Unknown', value: text || 'unknown' };
  }

  /** Resolve an MC answer to a defined choice, or null when nothing matches. */
  private matchChoice(
    node: ExecutionNode,
    input: InboundFlowInput,
  ): { label: string; value: string } | null {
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
    const normalizedInput = this.normalizeMcText(text);
    if (normalizedInput) {
      const byNormalizedLabel = choices.find(
        (c) => this.normalizeMcText(String(c.label ?? '')) === normalizedInput,
      );
      if (byNormalizedLabel) {
        const label = byNormalizedLabel.label ?? text;
        return { label, value: byNormalizedLabel.value ?? label };
      }

      const looseMatches = choices.filter((c) => {
        const normalizedLabel = this.normalizeMcText(String(c.label ?? ''));
        if (!normalizedLabel) return false;
        return (
          normalizedLabel.includes(normalizedInput) ||
          normalizedInput.includes(normalizedLabel)
        );
      });
      if (looseMatches.length === 1) {
        const match = looseMatches[0]!;
        const label = match.label ?? text;
        return { label, value: match.value ?? label };
      }
    }

    const byLabel = choices.find((c) => c.label?.trim() === text);
    if (byLabel) {
      return { label: byLabel.label ?? text, value: byLabel.value ?? text };
    }

    return null;
  }

  private normalizeMcText(value: string): string {
    return value.trim().toLowerCase().replace(/[.!?,;:]+$/g, '');
  }

  private renderNode(node: ExecutionNode, channel: string): ClientMessage {
    const fallback = String(node.data.message ?? node.data.questionText ?? '').trim();
    return {
      ...this.presenter.toClientMessage(node.platformPayload, channel, fallback),
      sourceNodeType: node.type,
    };
  }

  private resolveNext(graph: ExecutionGraph, nodeId: string, handle: string): string | null {
    return graph.edges[edgeKey(nodeId, handle)] ?? null;
  }

  private async completeSession(ctx: EngineContext, sessionId: string) {
    if (ctx.persist !== false) {
      await this.sessions.complete(sessionId, ctx.session.version);
    }
    ctx.session.status = 'completed';
  }
}
