import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { isMissingRelationError } from '../../../common/helpers/supabase-errors';
import { Profile } from '../../../common/types/profile.types';
import {
  CreateKnowledgeDatasetDto,
  PreviewKnowledgeReplyDto,
  UpdateKnowledgeDatasetDto,
  UpsertAiConfigDto,
} from './dto/ai.dto';
import { AiGenerationService } from './ai-generation.service';
import { GeminiApiError, throwGeminiHttpException } from './gemini.util';
import {
  KnowledgeDataset,
  normalizeKnowledgeDataset,
  readKnowledgeDatasets,
} from './ai-knowledge.util';

function formatConfig(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    model: row.model,
    systemPrompt: row.system_prompt,
    enabled: row.enabled,
    settings: row.settings ?? {},
    updatedAt: row.updated_at,
  };
}

function formatDataset(dataset: KnowledgeDataset) {
  return { ...dataset };
}

@Injectable()
export class AiService extends TenantAwareService {
  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly aiGeneration: AiGenerationService,
  ) {
    super(supabase, tenantScope);
  }

  async getConfig(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('ai_configs')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .maybeSingle();

    if (error) {
      if (isMissingRelationError(error)) {
        return { config: null };
      }
      throw error;
    }

    return { config: data ? formatConfig(data) : null };
  }

  async upsertConfig(profile: Profile, dto: UpsertAiConfigDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('ai_configs')
      .upsert(
        {
          company_id: scopedCompanyId,
          model: dto.model ?? 'gemini-2.5-flash',
          system_prompt: dto.systemPrompt,
          enabled: dto.enabled ?? false,
          settings: dto.settings ?? {},
        },
        { onConflict: 'company_id' },
      )
      .select('*')
      .single();

    if (error) {
      if (isMissingRelationError(error)) {
        return { config: null };
      }
      throw error ?? new Error('Failed to save AI config');
    }

    if (!data) throw new Error('Failed to save AI config');
    return { config: formatConfig(data) };
  }

  private async readSettings(companyId: string): Promise<Record<string, unknown>> {
    const { data, error } = await this.db
      .from('ai_configs')
      .select('settings')
      .eq('company_id', companyId)
      .maybeSingle();

    if (error) {
      if (isMissingRelationError(error)) {
        return {};
      }
      throw error;
    }

    const settings = data?.settings;
    return settings && typeof settings === 'object' && !Array.isArray(settings)
      ? (settings as Record<string, unknown>)
      : {};
  }

  private async writeSettings(companyId: string, settings: Record<string, unknown>) {
    const { error } = await this.db.from('ai_configs').upsert(
      {
        company_id: companyId,
        model: 'gemini-2.5-flash',
        enabled: false,
        settings,
      },
      { onConflict: 'company_id' },
    );

    if (error) {
      if (isMissingRelationError(error)) {
        return;
      }
      throw error;
    }
  }

  private async readDatasets(companyId: string): Promise<KnowledgeDataset[]> {
    const settings = await this.readSettings(companyId);
    return readKnowledgeDatasets(settings);
  }

  private async persistDatasets(companyId: string, datasets: KnowledgeDataset[]) {
    const settings = await this.readSettings(companyId);
    await this.writeSettings(companyId, {
      ...settings,
      knowledgeDatasets: datasets,
    });
  }

  async listKnowledgeDatasets(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const datasets = await this.readDatasets(scopedCompanyId);
    return { datasets: datasets.map(formatDataset) };
  }

  async getKnowledgeDataset(profile: Profile, datasetId: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const datasets = await this.readDatasets(scopedCompanyId);
    const dataset = datasets.find((row) => row.id === datasetId);
    if (!dataset) throw new NotFoundException('Knowledge dataset not found');
    return { dataset: formatDataset(dataset) };
  }

  async createKnowledgeDataset(
    profile: Profile,
    dto: CreateKnowledgeDatasetDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const datasets = await this.readDatasets(scopedCompanyId);
    const dataset: KnowledgeDataset = {
      id: randomUUID(),
      name: dto.name,
      contentType: dto.contentType,
      dataFormat: dto.dataFormat,
      files: [],
      freeTextContent: dto.freeTextContent ?? '',
      enabled: dto.enabled ?? true,
      updatedAt: new Date().toISOString(),
    };

    await this.persistDatasets(scopedCompanyId, [...datasets, dataset]);
    return { dataset: formatDataset(dataset) };
  }

  async updateKnowledgeDataset(
    profile: Profile,
    datasetId: string,
    dto: UpdateKnowledgeDatasetDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const datasets = await this.readDatasets(scopedCompanyId);
    const index = datasets.findIndex((row) => row.id === datasetId);
    if (index < 0) throw new NotFoundException('Knowledge dataset not found');

    const current = datasets[index]!;
    const next: KnowledgeDataset = {
      ...current,
      name: dto.name ?? current.name,
      contentType: dto.contentType ?? current.contentType,
      dataFormat: dto.dataFormat ?? current.dataFormat,
      freeTextContent: dto.freeTextContent ?? current.freeTextContent,
      enabled: dto.enabled ?? current.enabled,
      files: dto.files ?? current.files,
      updatedAt: new Date().toISOString(),
    };

    const updated = [...datasets];
    updated[index] = next;
    await this.persistDatasets(scopedCompanyId, updated);
    return { dataset: formatDataset(next) };
  }

  async deleteKnowledgeDataset(profile: Profile, datasetId: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const datasets = await this.readDatasets(scopedCompanyId);
    const next = datasets.filter((row) => row.id !== datasetId);
    if (next.length === datasets.length) {
      throw new NotFoundException('Knowledge dataset not found');
    }

    await this.persistDatasets(scopedCompanyId, next);
    return { ok: true };
  }

  async previewKnowledgeReply(profile: Profile, dto: PreviewKnowledgeReplyDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    let datasetDraft: KnowledgeDataset | undefined;
    if (dto.datasetId && dto.dataset) {
      const saved = (await this.readDatasets(scopedCompanyId)).find((row) => row.id === dto.datasetId);
      datasetDraft =
        normalizeKnowledgeDataset({
          id: dto.datasetId,
          name: dto.dataset.name ?? saved?.name ?? 'Untitled dataset',
          contentType: dto.dataset.contentType ?? saved?.contentType ?? 'FAQ',
          dataFormat: dto.dataset.dataFormat ?? saved?.dataFormat ?? 'JSON',
          freeTextContent: dto.dataset.freeTextContent ?? saved?.freeTextContent ?? '',
          enabled: dto.dataset.enabled ?? saved?.enabled ?? true,
          files: dto.dataset.files ?? saved?.files ?? [],
          updatedAt: saved?.updatedAt ?? new Date().toISOString(),
        }) ?? undefined;
    }

    try {
      const result = await this.aiGeneration.generateReply({
        companyId: scopedCompanyId,
        customerMessage: dto.message,
        history: dto.history,
        datasetDraft,
        previewDatasetId: dto.datasetId,
      });

      return {
        reply: result.text,
        needsAiReview: result.needsAiReview,
        knowledgeUsed: result.knowledgeUsed,
      };
    } catch (error) {
      if (error instanceof GeminiApiError) {
        throwGeminiHttpException(error);
      }
      throw error;
    }
  }
}
