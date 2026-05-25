import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../../config/supabase.service';
import { DEFAULT_AI_BEHAVIOR } from '../settings/settings.types';
import {
  buildKnowledgeContext,
  DEFAULT_AI_SYSTEM_PROMPT,
  KnowledgeDataset,
  KnowledgePreviewHistoryItem,
  mergeDatasetDraft,
  normalizeKnowledgeDataset,
  readKnowledgeDatasets,
} from './ai-knowledge.util';
import {
  GeminiApiError,
  parseGeminiErrorBody,
  resolveGeminiApiModel,
  throwMissingGeminiApiKey,
  throwGeminiHttpException,
} from './gemini.util';

const ESCALATION_SUGGESTION =
  'هل تريد التحدث مع موظف دعم؟ / Would you like to speak with a support agent?';

const LOW_CONFIDENCE_SIGNALS = [
  "i don't know",
  "i'm not sure",
  'i cannot help with that',
  'beyond my knowledge',
  'لا أعرف',
  'لست متأكد',
  'لا أستطيع المساعدة',
  'خارج نطاق معرفتي',
  'لا أملك هذه المعلومات',
];

const HUMAN_SUGGESTION_SIGNALS = [
  'talk to a human',
  'speak with a support agent',
  'connect you with a support agent',
  'connect you with an agent',
  'speak to someone',
  'human agent',
  'support agent',
  'representative',
  'تحدث مع موظف',
  'التحدث مع موظف',
  'موظف دعم',
  'تواصل مع الدعم',
];

export type WorkspaceAiConfig = {
  model: string;
  temperature: number;
  maxTokens: number;
  suggestEscalation: boolean;
  useCustomerHistory: boolean;
  enabled: boolean;
  systemPrompt: string;
  apiKey?: string;
};

export type GenerateAiReplyInput = {
  companyId: string;
  customerMessage: string;
  history?: KnowledgePreviewHistoryItem[];
  datasetDraft?: KnowledgeDataset;
  previewDatasetId?: string;
  workspaceInstruction?: string;
  /** When false, omit automatic human-handoff suggestions (e.g. outside business hours). */
  allowHumanEscalation?: boolean;
};

export type GenerateAiReplyResult = {
  text: string;
  needsAiReview: boolean;
  knowledgeUsed: boolean;
};

function containsKeyword(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((keyword) => {
    if (/[\u0600-\u06FF]/.test(keyword)) return text.includes(keyword);
    return lower.includes(keyword.toLowerCase());
  });
}

function detectEscalationSignals(responseText: string): boolean {
  return (
    containsKeyword(responseText, LOW_CONFIDENCE_SIGNALS) ||
    containsKeyword(responseText, HUMAN_SUGGESTION_SIGNALS)
  );
}

@Injectable()
export class AiGenerationService {
  private readonly logger = new Logger(AiGenerationService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {}

  async loadWorkspaceAiConfig(companyId: string | null): Promise<WorkspaceAiConfig> {
    const defaults: WorkspaceAiConfig = {
      model: 'gemini-2.5-flash',
      temperature: 0.7,
      maxTokens: 1024,
      suggestEscalation: DEFAULT_AI_BEHAVIOR.escalate,
      useCustomerHistory: DEFAULT_AI_BEHAVIOR.history,
      enabled: true,
      systemPrompt: DEFAULT_AI_SYSTEM_PROMPT,
    };

    if (!companyId) return defaults;

    const { data: aiRow } = await this.supabase.client
      .from('ai_configs')
      .select('*')
      .eq('company_id', companyId)
      .maybeSingle();

    if (!aiRow) return defaults;

    const settings = (aiRow.settings ?? {}) as Record<string, unknown>;
    const behavior = (settings.behavior ?? {}) as Record<string, unknown>;
    const systemPrompt =
      typeof aiRow.system_prompt === 'string' && aiRow.system_prompt.trim()
        ? aiRow.system_prompt.trim()
        : DEFAULT_AI_SYSTEM_PROMPT;

    return {
      model: (aiRow.model as string) ?? defaults.model,
      temperature: Number(settings.temperature ?? defaults.temperature),
      maxTokens: Number(settings.maxTokens ?? defaults.maxTokens),
      suggestEscalation: Boolean(behavior.escalate ?? defaults.suggestEscalation),
      useCustomerHistory: Boolean(behavior.history ?? defaults.useCustomerHistory),
      enabled: Boolean(aiRow.enabled ?? defaults.enabled),
      systemPrompt,
      apiKey: typeof settings.apiKey === 'string' ? settings.apiKey : undefined,
    };
  }

  async loadKnowledgeDatasets(companyId: string): Promise<KnowledgeDataset[]> {
    const { data: aiRow } = await this.supabase.client
      .from('ai_configs')
      .select('settings')
      .eq('company_id', companyId)
      .maybeSingle();

    const settings = (aiRow?.settings ?? {}) as Record<string, unknown>;
    return readKnowledgeDatasets(settings);
  }

  resolveKnowledgeDatasets(
    datasets: KnowledgeDataset[],
    options?: { datasetDraft?: KnowledgeDataset; previewDatasetId?: string },
  ): { datasets: KnowledgeDataset[]; includeIds?: Set<string> } {
    let merged = datasets;
    const includeIds = new Set<string>();

    if (options?.datasetDraft) {
      merged = mergeDatasetDraft(datasets, options.datasetDraft, { alwaysIncludeDraft: true });
      includeIds.add(options.datasetDraft.id);
    }

    if (options?.previewDatasetId) {
      includeIds.add(options.previewDatasetId);
    }

    return {
      datasets: merged,
      includeIds: includeIds.size > 0 ? includeIds : undefined,
    };
  }

  buildSystemInstruction(
    systemPrompt: string,
    knowledgeContext: string,
    workspaceInstruction?: string,
  ): string {
    const parts = [systemPrompt.trim()];
    if (workspaceInstruction?.trim()) {
      parts.push(workspaceInstruction.trim());
    }
    if (knowledgeContext.trim()) {
      parts.push(
        'Use the following company knowledge when answering. Prefer facts from this knowledge over general assumptions. If the answer is not in the knowledge base, say you do not have that information.',
        knowledgeContext.trim(),
      );
    }
    return parts.join('\n\n');
  }

  buildGeminiContents(
    customerMessage: string,
    history?: KnowledgePreviewHistoryItem[],
  ): Array<{ role: string; parts: Array<{ text: string }> }> {
    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];

    for (const item of history ?? []) {
      const text = item.text.trim();
      if (!text) continue;
      contents.push({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      });
    }

    contents.push({
      role: 'user',
      parts: [{ text: customerMessage.trim() }],
    });

    return contents;
  }

  async generateReply(input: GenerateAiReplyInput): Promise<GenerateAiReplyResult> {
    const aiConfig = await this.loadWorkspaceAiConfig(input.companyId);
    const apiKey =
      aiConfig.apiKey ??
      this.config.get<string>('GEMINI_API_KEY') ??
      this.config.get<string>('GEMINI_KEY');

    if (!apiKey) {
      throwMissingGeminiApiKey();
    }

    const savedDatasets = await this.loadKnowledgeDatasets(input.companyId);
    const draft =
      input.datasetDraft ??
      (input.previewDatasetId
        ? normalizeKnowledgeDataset(
            savedDatasets.find((row) => row.id === input.previewDatasetId) ?? null,
          ) ?? undefined
        : undefined);

    const { datasets, includeIds } = this.resolveKnowledgeDatasets(savedDatasets, {
      datasetDraft: draft ?? undefined,
      previewDatasetId: input.previewDatasetId,
    });

    const knowledgeContext = buildKnowledgeContext(datasets, { includeDatasetIds: includeIds });
    const systemInstruction = this.buildSystemInstruction(
      aiConfig.systemPrompt,
      knowledgeContext,
      input.workspaceInstruction,
    );

    const history =
      aiConfig.useCustomerHistory || input.history?.length ? (input.history ?? []) : [];

    const geminiModel = resolveGeminiApiModel(aiConfig.model);
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: this.buildGeminiContents(input.customerMessage, history),
          generationConfig: {
            temperature: aiConfig.temperature,
            maxOutputTokens: aiConfig.maxTokens,
          },
        }),
      },
    );

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      this.logger.error({ status: response.status, errorBody }, 'Gemini API error');
      throw new GeminiApiError(response.status, parseGeminiErrorBody(errorBody));
    }

    const result = await response.json();
    let text =
      result.candidates?.[0]?.content?.parts?.[0]?.text ??
      'Sorry, I could not generate a response.';

    let needsAiReview = false;
    const allowHumanEscalation = input.allowHumanEscalation ?? true;
    if (aiConfig.suggestEscalation && allowHumanEscalation && detectEscalationSignals(text)) {
      text = `${text.trim()}\n\n${ESCALATION_SUGGESTION}`;
      needsAiReview = true;
    }

    return {
      text: text.trim(),
      needsAiReview,
      knowledgeUsed: Boolean(knowledgeContext.trim()),
    };
  }
}

export { ESCALATION_SUGGESTION };
