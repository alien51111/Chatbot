/**
 * Knowledge base — client-side persistence (localStorage) for development.
 *
 * Backend integration later: swap `persistAll`/`loadAll` for REST calls returning
 * the same shapes (`KnowledgeDataset`, `KnowledgeUploadedFile`).
 */

export type KnowledgeContentType = "FAQ" | "Company Profile" | "Workflow" | "Other";

export type KnowledgeDataFormat = "JSON" | "Plain Text" | "Structured Form" | "Free Text";

export type KnowledgeUploadedFile = {
  /** Client id; backend may replace with blob/storage id after upload */
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  /** Text excerpt for preview / mock RAG (large files capped in-browser) */
  excerpt: string;
  uploadedAt: string;
};

export type KnowledgeDataset = {
  id: string;
  name: string;
  contentType: KnowledgeContentType;
  dataFormat: KnowledgeDataFormat;
  files: KnowledgeUploadedFile[];
  /** When dataFormat is Free Text — source for mock corpus until backend indexing. */
  freeTextContent: string;
  enabled: boolean;
  updatedAt: string;
};

const STORAGE_KEY = "kt-vitas-knowledge-datasets";
const KB_EVENT = "kt-knowledge-change";

const EXCERPT_MAX = 12_000;

/** Matches max excerpt length stored on uploaded files — free-text corpus uses the same cap in-browser. */
export const KNOWLEDGE_FREE_TEXT_CHAR_LIMIT = EXCERPT_MAX;

function pastHours(h: number): string {
  return new Date(Date.now() - h * 3600 * 1000).toISOString();
}

function pastDays(d: number): string {
  return new Date(Date.now() - d * 86400 * 1000).toISOString();
}

export const KNOWLEDGE_SEED: KnowledgeDataset[] = [
  {
    id: "seed-1",
    name: "Knowledge Base",
    contentType: "FAQ",
    dataFormat: "JSON",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastHours(24),
  },
  {
    id: "seed-2",
    name: "Clarinic Base",
    contentType: "Workflow",
    dataFormat: "Structured Form",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastHours(24),
  },
  {
    id: "seed-3",
    name: "Documens.com",
    contentType: "Company Profile",
    dataFormat: "Plain Text",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastHours(24),
  },
  {
    id: "seed-4",
    name: "Knowledge Base",
    contentType: "Other",
    dataFormat: "JSON",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastHours(24),
  },
  {
    id: "seed-5",
    name: "Chatannlk.com",
    contentType: "FAQ",
    dataFormat: "Plain Text",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastDays(10),
  },
  {
    id: "seed-6",
    name: "Chatage.com",
    contentType: "Workflow",
    dataFormat: "Structured Form",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastDays(10),
  },
  {
    id: "seed-7",
    name: "Kirimort Source",
    contentType: "Other",
    dataFormat: "JSON",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastHours(24),
  },
  {
    id: "seed-8",
    name: "Knowledge.com",
    contentType: "FAQ",
    dataFormat: "JSON",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastDays(10),
  },
  {
    id: "seed-9",
    name: "Reimanthon.com",
    contentType: "Workflow",
    dataFormat: "Plain Text",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastDays(10),
  },
  {
    id: "seed-10",
    name: "Charts.AAI",
    contentType: "Company Profile",
    dataFormat: "Structured Form",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: pastDays(24),
  },
];

function safeParse(raw: string | null): KnowledgeDataset[] | null {
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return null;
    return v
      .map((row): KnowledgeDataset | null => {
        if (!row || typeof row !== "object") return null;
        const r = row as Record<string, unknown>;
        const id = typeof r.id === "string" ? r.id : "";
        const name = typeof r.name === "string" ? r.name : "";
        const contentTypes: KnowledgeContentType[] = ["FAQ", "Company Profile", "Workflow", "Other"];
        const formatTypes: KnowledgeDataFormat[] = ["JSON", "Plain Text", "Structured Form", "Free Text"];
        const contentType =
          typeof r.contentType === "string" && contentTypes.includes(r.contentType as KnowledgeContentType)
            ? (r.contentType as KnowledgeContentType)
            : "FAQ";
        const dataFormat =
          typeof r.dataFormat === "string" && formatTypes.includes(r.dataFormat as KnowledgeDataFormat)
            ? (r.dataFormat as KnowledgeDataFormat)
            : "JSON";
        const enabled = typeof r.enabled === "boolean" ? r.enabled : true;
        const updatedAt = typeof r.updatedAt === "string" ? r.updatedAt : new Date().toISOString();
        const filesRaw = Array.isArray(r.files) ? r.files : [];
        const files = filesRaw
          .map((f): KnowledgeUploadedFile | null => {
            if (!f || typeof f !== "object") return null;
            const fr = f as Record<string, unknown>;
            return {
              id:
                typeof fr.id === "string"
                  ? fr.id
                  : `legacy-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)}`,
              name: typeof fr.name === "string" ? fr.name : "file",
              sizeBytes: typeof fr.sizeBytes === "number" ? fr.sizeBytes : 0,
              mimeType: typeof fr.mimeType === "string" ? fr.mimeType : "application/octet-stream",
              excerpt: typeof fr.excerpt === "string" ? fr.excerpt : "",
              uploadedAt: typeof fr.uploadedAt === "string" ? fr.uploadedAt : new Date().toISOString(),
            };
          })
          .filter((x): x is KnowledgeUploadedFile => x !== null);
        let freeTextContent = "";
        if (typeof r.freeTextContent === "string") {
          freeTextContent = r.freeTextContent.slice(0, EXCERPT_MAX);
        }
        if (!id) return null;
        return {
          id,
          name,
          contentType,
          dataFormat,
          files,
          freeTextContent,
          enabled,
          updatedAt,
        };
      })
      .filter((x): x is KnowledgeDataset => x !== null);
  } catch {
    return null;
  }
}

export function notifyKnowledgeListeners(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(KB_EVENT));
}

export function subscribeKnowledge(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(KB_EVENT, callback);
  return () => window.removeEventListener(KB_EVENT, callback);
}

/** Server / first paint: seeded defaults (no storage read). */
export function getKnowledgeSeedSnapshot(): KnowledgeDataset[] {
  return KNOWLEDGE_SEED;
}

export function loadKnowledgeDatasets(): KnowledgeDataset[] {
  if (typeof window === "undefined") return KNOWLEDGE_SEED;
  const parsed = safeParse(localStorage.getItem(STORAGE_KEY));
  if (parsed === null || parsed.length === 0) {
    persistKnowledgeDatasets(KNOWLEDGE_SEED);
    return KNOWLEDGE_SEED;
  }
  return parsed;
}

export function persistKnowledgeDatasets(datasets: KnowledgeDataset[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(datasets));
    notifyKnowledgeListeners();
  } catch (e) {
    console.warn("[knowledgeBase] persist failed", e);
  }
}

export function createEmptyDataset(): KnowledgeDataset {
  const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `ds-${Date.now()}`;
  return {
    id,
    name: "Untitled dataset",
    contentType: "FAQ",
    dataFormat: "JSON",
    files: [],
    freeTextContent: "",
    enabled: true,
    updatedAt: new Date().toISOString(),
  };
}

function tokenize(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1),
  );
}

export function datasetCorpus(dataset: KnowledgeDataset): string {
  if (dataset.dataFormat === "Free Text") {
    return dataset.freeTextContent.trim();
  }
  return dataset.files.map((f) => f.excerpt.trim()).filter(Boolean).join("\n\n").trim();
}

export function mockAgentReply(question: string, dataset: KnowledgeDataset): string {
  const qNorm = question.trim();
  const corpus = datasetCorpus(dataset);
  const corpusLower = corpus.toLowerCase();

  if (!dataset.enabled) {
    return `This dataset ("${dataset.name}") is currently disabled for the assistant. Enable it from the Library to include it in mock answers.`;
  }

  if (!corpus) {
    const hintFree =
      dataset.dataFormat === "Free Text"
        ? "Nothing is typed yet—add knowledge in the free-text box."
        : "Nothing is indexed yet—upload .json, .txt, or .csv files or switch to Free Text.";
    return `I'm a mock AI assistant answering from "${dataset.name}" (${dataset.contentType}, ${dataset.dataFormat}). ${hintFree} Save and the real backend will index full content later.`;
  }

  const qTok = tokenize(qNorm);
  if (qTok.size === 0) {
    return `Ask a question about the content in "${dataset.name}". I'll surface the closest matching passage from your knowledge (mock retrieval).`;
  }

  const chunks = corpus.split(/\n\n+/).map((c) => c.trim()).filter(Boolean);
  const sentences = chunks.length > 0 ? chunks : corpus.split(/(?<=[.!?])\s+/).map((c) => c.trim()).filter(Boolean);

  let best = { score: 0, snippet: sentences[0] ?? corpus.slice(0, 400) };
  for (const s of sentences) {
    const sTok = tokenize(s);
    let overlap = 0;
    for (const t of qTok) {
      if (sTok.has(t)) overlap++;
      else if (sLowerIncludes(s.toLowerCase(), t)) overlap += 0.5;
    }
    const score = overlap / Math.max(qTok.size, 1);
    if (score > best.score) best = { score, snippet: s };
  }

  if (best.score <= 0) {
    const hint = corpusLower.includes("faq") ? "Try questions that match headings or FAQ items in your file." : "";
    return `Based on **${dataset.name}** [mock retrieval]: I could not confidently match "${qNorm.slice(0, 80)}${qNorm.length > 80 ? "…" : ""}" to an excerpt. ${hint} When the backend agent is live, it will use embeddings over the full files, not just these browser previews.`;
  }

  const clipped = best.snippet.length > 900 ? `${best.snippet.slice(0, 900)}…` : best.snippet;
  return `Based on **${dataset.name}** [mock RAG]:\n\n${clipped}\n\n—\n*This is a front-end preview. Production answers will come from your API after indexing.*`;
}

function sLowerIncludes(s: string, word: string): boolean {
  return s.includes(word);
}

const ACCEPT_EXT = /\.(json|txt|csv)$/i;

export async function browserFileToKnowledgeFile(file: File): Promise<KnowledgeUploadedFile> {
  const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `f-${Date.now()}`;
  const mimeType = file.type || "application/octet-stream";
  const textish = ACCEPT_EXT.test(file.name) || mimeType.startsWith("text/") || mimeType === "application/json";
  let excerpt = "";
  if (textish && file.size <= 5 * 1024 * 1024) {
    try {
      excerpt = (await file.text()).slice(0, EXCERPT_MAX);
    } catch {
      excerpt = "(Could not read file text in this browser.)";
    }
  } else if (!textish) {
    excerpt = `[Non-text file: ${file.name}. Full content will be available after backend upload & indexing.]`;
  } else {
    excerpt = "(File is large; only the backend will read the full contents in production.)";
  }

  return {
    id,
    name: file.name,
    sizeBytes: file.size,
    mimeType,
    excerpt,
    uploadedAt: new Date().toISOString(),
  };
}

export function formatRelativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} hours ago`;
  const d = Math.floor(h / 24);
  if (d < 14) return `${d} days ago`;
  return new Date(iso).toLocaleDateString();
}

/** Shape you can POST to a future `/api/knowledge/datasets` */
export function datasetToApiPayload(d: KnowledgeDataset): Record<string, unknown> {
  return {
    id: d.id,
    name: d.name,
    contentType: d.contentType,
    dataFormat: d.dataFormat,
    freeTextContent: d.dataFormat === "Free Text" ? d.freeTextContent : "",
    enabled: d.enabled,
    updatedAt: d.updatedAt,
    files: d.files.map((f) => ({
      id: f.id,
      name: f.name,
      sizeBytes: f.sizeBytes,
      mimeType: f.mimeType,
      uploadedAt: f.uploadedAt,
    })),
  };
}
