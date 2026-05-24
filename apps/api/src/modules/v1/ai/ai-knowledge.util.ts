import { randomUUID } from 'crypto';

export type KnowledgeUploadedFile = {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  excerpt: string;
  uploadedAt: string;
};

export type KnowledgeDataset = {
  id: string;
  name: string;
  contentType: string;
  dataFormat: string;
  files: KnowledgeUploadedFile[];
  freeTextContent: string;
  enabled: boolean;
  updatedAt: string;
};

export type KnowledgePreviewHistoryItem = {
  role: 'user' | 'assistant';
  text: string;
};

export function normalizeKnowledgeDataset(raw: unknown): KnowledgeDataset | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const id = typeof row.id === 'string' ? row.id : '';
  if (!id) return null;

  const filesRaw = Array.isArray(row.files) ? row.files : [];
  const files = filesRaw
    .map((file): KnowledgeUploadedFile | null => {
      if (!file || typeof file !== 'object') return null;
      const f = file as Record<string, unknown>;
      return {
        id: typeof f.id === 'string' ? f.id : randomUUID(),
        name: typeof f.name === 'string' ? f.name : 'file',
        sizeBytes: typeof f.sizeBytes === 'number' ? f.sizeBytes : 0,
        mimeType: typeof f.mimeType === 'string' ? f.mimeType : 'application/octet-stream',
        excerpt: typeof f.excerpt === 'string' ? f.excerpt : '',
        uploadedAt: typeof f.uploadedAt === 'string' ? f.uploadedAt : new Date().toISOString(),
      };
    })
    .filter((file): file is KnowledgeUploadedFile => file !== null);

  return {
    id,
    name: typeof row.name === 'string' ? row.name : 'Untitled dataset',
    contentType: typeof row.contentType === 'string' ? row.contentType : 'FAQ',
    dataFormat: typeof row.dataFormat === 'string' ? row.dataFormat : 'JSON',
    files,
    freeTextContent: typeof row.freeTextContent === 'string' ? row.freeTextContent : '',
    enabled: typeof row.enabled === 'boolean' ? row.enabled : true,
    updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString(),
  };
}

export function readKnowledgeDatasets(settings: Record<string, unknown>): KnowledgeDataset[] {
  const raw = settings.knowledgeDatasets;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((row) => normalizeKnowledgeDataset(row))
    .filter((row): row is KnowledgeDataset => row !== null);
}

export function datasetCorpus(dataset: KnowledgeDataset): string {
  if (dataset.dataFormat === 'Free Text') {
    return dataset.freeTextContent.trim();
  }

  return dataset.files
    .map((file) => file.excerpt.trim())
    .filter(Boolean)
    .join('\n\n')
    .trim();
}

export function buildKnowledgeContext(
  datasets: KnowledgeDataset[],
  options?: { includeDatasetIds?: Set<string> },
): string {
  const includeIds = options?.includeDatasetIds;
  const active = datasets.filter((dataset) => {
    if (includeIds?.has(dataset.id)) return true;
    return dataset.enabled;
  });

  const sections = active
    .map((dataset) => {
      const corpus = datasetCorpus(dataset);
      if (!corpus) return null;
      return `### ${dataset.name} (${dataset.contentType})\n${corpus}`;
    })
    .filter((section): section is string => section !== null);

  if (sections.length === 0) return '';

  return `Company knowledge base:\n\n${sections.join('\n\n---\n\n')}`;
}

export function mergeDatasetDraft(
  datasets: KnowledgeDataset[],
  draft: KnowledgeDataset,
  options?: { alwaysIncludeDraft?: boolean },
): KnowledgeDataset[] {
  const index = datasets.findIndex((row) => row.id === draft.id);
  const merged = index >= 0 ? [...datasets] : [...datasets, draft];
  if (index >= 0) merged[index] = draft;

  if (options?.alwaysIncludeDraft && !draft.enabled) {
    return merged;
  }

  return merged;
}

export const DEFAULT_AI_SYSTEM_PROMPT =
  'You are a helpful customer support assistant for this company. Answer customer questions clearly and concisely using the company knowledge base when relevant. If the knowledge base does not contain the answer, say so honestly. Match the customer language when possible (Arabic or English).';
