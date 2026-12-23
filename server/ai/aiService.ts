import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export type AIProviderId =
  | 'gemini-3.8-flash'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'groq-qwen3.8'
  | 'groq-gpt-oss-120b'
  | 'cerebras-gpt-oss-120b'
  | 'openrouter-free'
  | 'openrouter-nemotron-ultra'
  | 'mistral-large'
  | 'ollama-local';

export type AIGroundingMode = 'internal-only' | 'with-web-sources';

export type AIActionType =
  | 'summarize'
  | 'auto-frame'
  | 'explain-selection'
  | 'ask';

export interface AIProviderInfo {
  id: AIProviderId;
  label: string;
  modelName: string;
  tierLabel: string;
  description: string;
  envVarName: string;
  supportsWebSearch: boolean;
  configured: boolean;
}

export interface AIDocumentBlockInput {
  id: string;
  kind: string;
  text: string;
  rows?: string[][];
}

export interface AIDocumentInput {
  fileName: string;
  blocks: AIDocumentBlockInput[];
}

export interface AIChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIAnalyzeRequest {
  provider?: AIProviderId | string;
  groundingMode?: AIGroundingMode;
  action: AIActionType;
  question?: string;
  selectedText?: string;
  history?: AIChatTurn[];
  document: AIDocumentInput;
  documents?: AIDocumentInput[];
}

export interface AISuggestedFrame {
  blockId: string;
  reason: string;
}

export interface AISourceCitation {
  title: string;
  uri: string;
}

export interface AIAnalyzeResponse {
  answer: string;
  suggestedFrames?: AISuggestedFrame[];
  sources?: AISourceCitation[];
  searchQueries?: string[];
  groundingMode: AIGroundingMode;
  modelUsed: string;
  provider: AIProviderId;
}

interface ProviderDefinition {
  id: AIProviderId;
  label: string;
  modelName: string;
  tierLabel: string;
  description: string;
  envVarName: string;
  supportsWebSearch: boolean;
  maxChars: number;
  endpoint?: string;
}

const PROVIDER_DEFS: ProviderDefinition[] = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    modelName: 'gemini-3.8-flash',
    tierLabel: 'Google AI Studio · Miễn phí',
    description: 'Đời mới nhất cân bằng tốc độ, ngữ cảnh dài & Google Search nguồn uy tín.',
    envVarName: 'GEMINI_API_KEY',
    supportsWebSearch: true,
    maxChars: 120_000,
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    modelName: 'gemini-4-hydrogen',
    tierLabel: 'Google AI Studio · Gemini 4 Free',
    description: 'Thế hệ Gemini 4 đầu tiên có bản miễn phí, hỗ trợ Google Search.',
    envVarName: 'GEMINI_API_KEY',
    supportsWebSearch: true,
    maxChars: 120_000,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    modelName: 'gemini-3.5-flash-lite',
    tierLabel: 'Google AI Studio · Siêu nhẹ Free',
    description: 'Rất nhanh, phù hợp tóm tắt và tra cứu nhanh hạn mức cao.',
    envVarName: 'GEMINI_API_KEY',
    supportsWebSearch: true,
    maxChars: 120_000,
  },
  {
    id: 'groq-qwen3.8',
    label: 'Qwen 3.8 27B (Groq)',
    modelName: 'qwen/qwen3.8-27b',
    tierLabel: 'Groq · Siêu tốc Free',
    description: 'Phản hồi tức thì trên phần cứng LPU, rất mượt với tiếng Việt.',
    envVarName: 'GROQ_API_KEY',
    supportsWebSearch: false,
    maxChars: 45_000,
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
  },
  {
    id: 'groq-gpt-oss-120b',
    label: 'GPT-OSS 120B (Groq)',
    modelName: 'openai/gpt-oss-120b',
    tierLabel: 'Groq · Flagship Free',
    description: 'Mô hình 120B tốc độ cao trên Groq free tier.',
    envVarName: 'GROQ_API_KEY',
    supportsWebSearch: false,
    maxChars: 45_000,
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
  },
  {
    id: 'cerebras-gpt-oss-120b',
    label: 'GPT-OSS 120B (Cerebras)',
    modelName: 'gpt-oss-120b',
    tierLabel: 'Cerebras · ~1M token/ngày',
    description: 'Throughput cực lớn trên Cerebras free tier.',
    envVarName: 'CEREBRAS_API_KEY',
    supportsWebSearch: false,
    maxChars: 45_000,
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
  },
  {
    id: 'openrouter-free',
    label: 'OpenRouter Auto Free',
    modelName: 'openrouter/free',
    tierLabel: 'OpenRouter · Tự xoay Free',
    description: 'Tự chọn model miễn phí mạnh nhất đang hoạt động trên OpenRouter.',
    envVarName: 'OPENROUTER_API_KEY',
    supportsWebSearch: false,
    maxChars: 60_000,
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
  },
  {
    id: 'openrouter-nemotron-ultra',
    label: 'Nemotron 3 Ultra 550B',
    modelName: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    tierLabel: 'OpenRouter · 1M ctx Free',
    description: 'NVIDIA 550B miễn phí với cửa sổ ngữ cảnh 1M token cho tài liệu dài.',
    envVarName: 'OPENROUTER_API_KEY',
    supportsWebSearch: false,
    maxChars: 100_000,
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
  },
  {
    id: 'mistral-large',
    label: 'Mistral Large Latest',
    modelName: 'mistral-large-latest',
    tierLabel: 'Mistral Studio · Free mode',
    description: 'Mô hình flagship của Mistral Studio ở chế độ miễn phí.',
    envVarName: 'MISTRAL_API_KEY',
    supportsWebSearch: false,
    maxChars: 60_000,
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
  },
  {
    id: 'ollama-local',
    label: 'Ollama Local',
    modelName: 'qwen3:8b',
    tierLabel: 'Offline · Không cần key',
    description: 'Chạy cục bộ hoàn toàn trên máy tính cá nhân.',
    envVarName: 'OLLAMA_URL',
    supportsWebSearch: false,
    maxChars: 45_000,
  },
];

// Track keys originally loaded from local .env/.env.local so we can hot-reload changes immediately
const localEnvSnapshot = new Map<string, string>();

export function reloadLocalEnv(): void {
  // Never read .env files from disk in production/cloud runtimes
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    return;
  }

  const candidates = ['.env', '.env.local'];
  const foundKeys = new Map<string, string>();

  for (const file of candidates) {
    const fullPath = path.resolve(process.cwd(), file);
    if (!existsSync(fullPath)) continue;
    try {
      const content = readFileSync(fullPath, 'utf-8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (key) {
          foundKeys.set(key, val);
        }
      }
    } catch {
      // Ignore unreadable env files
    }
  }

  for (const [key, val] of foundKeys.entries()) {
    const prev = localEnvSnapshot.get(key);
    if (process.env[key] === undefined || process.env[key] === prev || prev !== undefined) {
      process.env[key] = val;
      localEnvSnapshot.set(key, val);
    }
  }
}

export function normalizeProviderId(raw?: string): AIProviderId {
  if (!raw) return 'gemini-3.8-flash';
  const match = PROVIDER_DEFS.find((p) => p.id === raw);
  return match ? match.id : 'gemini-3.8-flash';
}

function getKeyForProvider(provider: AIProviderId): string | undefined {
  if (provider === 'ollama-local') {
    return process.env.OLLAMA_ENABLED === 'true' ? 'local' : undefined;
  }
  const meta = PROVIDER_DEFS.find((p) => p.id === provider);
  if (!meta) return undefined;

  if (meta.envVarName === 'GEMINI_API_KEY') {
    const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    return key || undefined;
  }

  const key = (process.env[meta.envVarName] || '').trim();
  return key || undefined;
}

export function listAIProviders(): AIProviderInfo[] {
  reloadLocalEnv();
  const ollamaModel = (process.env.OLLAMA_MODEL || '').trim() || 'qwen3:8b';
  return PROVIDER_DEFS.map((p) => ({
    id: p.id,
    label: p.label,
    modelName: p.id === 'ollama-local' ? ollamaModel : p.modelName,
    tierLabel: p.tierLabel,
    description: p.description,
    envVarName: p.envVarName,
    supportsWebSearch: p.supportsWebSearch,
    configured: Boolean(getKeyForProvider(p.id)),
  }));
}

export function isAnyAIConfigured(): boolean {
  reloadLocalEnv();
  return PROVIDER_DEFS.some(
    (p) => p.id !== 'ollama-local' && Boolean(getKeyForProvider(p.id))
  );
}

function requireKeyOrThrow(provider: AIProviderId): string {
  const key = getKeyForProvider(provider);
  if (key) return key;

  const meta = PROVIDER_DEFS.find((p) => p.id === provider);
  const envName = meta?.envVarName ?? 'GEMINI_API_KEY';
  throw new Error(
    `Chưa điền ${envName} trong file .env (thư mục reader/.env) hoặc Environment Variables trên Vercel.`
  );
}

function stripThinkingTags(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function formatSingleDocumentBlocks(
  blocks: AIDocumentBlockInput[],
  maxChars: number,
  collectIds?: Set<string>
): { body: string; truncated: boolean } {
  const lines: string[] = [];
  let totalChars = 0;
  let truncated = false;

  for (const blk of blocks) {
    if (blk.kind === 'page-break') continue;
    let text = (blk.text ?? '').trim();
    if (blk.kind === 'table' && blk.rows && blk.rows.length > 0) {
      text = blk.rows
        .slice(0, 40)
        .map((r) => r.filter(Boolean).join(' | '))
        .filter(Boolean)
        .join('\n');
    } else if (!text && blk.rows && blk.rows.length > 0) {
      text = blk.rows
        .slice(0, 30)
        .map((r) => r.filter(Boolean).join(' | '))
        .filter(Boolean)
        .join('\n');
    }
    if (!text) continue;

    const entry = `[${blk.id}] ${text}`;
    if (totalChars + entry.length > maxChars) {
      const remaining = maxChars - totalChars;
      if (remaining > 200) {
        lines.push(`${entry.slice(0, remaining)}...`);
        collectIds?.add(blk.id);
      }
      truncated = true;
      break;
    }

    lines.push(entry);
    collectIds?.add(blk.id);
    totalChars += entry.length + 2;
  }

  return { body: lines.join('\n\n'), truncated };
}

function buildMultiDocumentContext(
  docs: AIDocumentInput[],
  maxChars: number
): { context: string; validBlockIds: Set<string>; truncated: boolean } {
  const validBlockIds = new Set<string>();
  if (docs.length === 1) {
    const res = formatSingleDocumentBlocks(docs[0].blocks, maxChars, validBlockIds);
    return {
      context: `Tên tài liệu: ${docs[0].fileName}\n\n${res.body}`,
      validBlockIds,
      truncated: res.truncated,
    };
  }

  const perDocBudget = Math.max(4_000, Math.floor(maxChars / docs.length));
  const sections: string[] = [];
  let anyTruncated = false;

  docs.forEach((doc, i) => {
    const res = formatSingleDocumentBlocks(
      doc.blocks,
      perDocBudget,
      i === 0 ? validBlockIds : undefined
    );
    if (res.truncated) anyTruncated = true;
    sections.push(`=== TÀI LIỆU ${i + 1}: ${doc.fileName} ===\n\n${res.body}`);
  });

  return {
    context: sections.join('\n\n---\n\n'),
    validBlockIds,
    truncated: anyTruncated,
  };
}

function buildConversationPayload(
  req: AIAnalyzeRequest,
  groundingMode: AIGroundingMode,
  supportsWebSearch: boolean,
  context: string,
  docCount: number,
  truncated: boolean
): { system: string; turns: AIChatTurn[] } {
  const truncNote = truncated
    ? '\n(Lưu ý: Tài liệu rất dài nên nội dung gửi phân tích đã được rút gọn một phần.)'
    : '';

  if (req.action === 'auto-frame') {
    return {
      system:
        'Bạn là chuyên gia phân tích tài liệu. Nhiệm vụ: chọn ra 3 đến 8 đoạn quan trọng nhất (dựa vào mã đoạn [blk-X] có trong tài liệu tải lên) để đóng khung highlight cho người đọc. CHỈ dựa vào nội dung tài liệu. BẮT BUỘC chỉ trả về JSON hợp lệ theo đúng schema, không giải thích ngoài JSON: {"summary":"tóm tắt ngắn 2-3 câu bằng tiếng Việt","highlights":[{"blockId":"blk-X","reason":"lý do ngắn gọn dưới 20 từ"}]}',
      turns: [
        {
          role: 'user',
          content: `Hãy phân tích tài liệu sau và chọn các đoạn cốt lõi nhất cần đóng khung highlight.${truncNote}\n\n${context}`,
        },
      ],
    };
  }

  const useWeb = groundingMode === 'with-web-sources';
  const multiDocNote =
    docCount > 1
      ? `Người dùng đang mở ${docCount} tài liệu cùng lúc. Khi trả lời hoặc so sánh, hãy nêu rõ thông tin nằm ở tài liệu nào.`
      : '';

  const systemPrompt = [
    useWeb
      ? [
          'Bạn là trợ lý nghiên cứu và đọc hiểu tài liệu tiếng Việt.',
          supportsWebSearch
            ? 'Tài liệu tải lên là nguồn ngữ cảnh chính; bạn được phép sử dụng Google Search để tra cứu và đối chiếu thêm các nguồn uy tín bên ngoài.'
            : 'Tài liệu tải lên là nguồn ngữ cảnh chính; hãy bổ sung bối cảnh từ kiến thức chuyên môn đáng tin cậy khi cần, và lưu ý rằng model này không tự truy cập web trực tiếp.',
          'Ưu tiên nguồn chính thức như cổng thông tin chính phủ, văn bản quy phạm pháp luật, chuẩn mực nghề nghiệp hoặc tổ chức học thuật.',
          'Trình bày mạch lạc, ngắn gọn bằng tiếng Việt (ưu tiên gạch đầu dòng). Phân tách rõ phần **Từ tài liệu** và phần **Từ nguồn uy tín bên ngoài**.',
        ].join(' ')
      : [
          'Bạn là trợ lý đọc hiểu tài liệu tiếng Việt hoạt động nghiêm ngặt ở chế độ NỘI BỘ TÀI LIỆU.',
          'CHỈ được trả lời dựa trên thông tin xuất hiện trực tiếp trong nội dung tài liệu tải lên. Tuyệt đối KHÔNG sử dụng kiến thức bên ngoài hay suy diễn thêm ngoài văn bản.',
          'Nếu tài liệu không đề cập hoặc không đủ căn cứ để trả lời, hãy nêu rõ: "Tài liệu tải lên không đề cập đến thông tin này." và gợi ý người dùng bật chế độ "Kèm nguồn uy tín" nếu cần tra cứu thêm bên ngoài.',
          'Trả lời trực tiếp vào trọng tâm, ngắn gọn, dùng gạch đầu dòng rõ ràng, dễ đọc.',
        ].join(' '),
    multiDocNote,
  ]
    .filter(Boolean)
    .join(' ');

  let currentUserMsg: string;
  if (req.action === 'summarize') {
    const webClause = useWeb
      ? ' Đồng thời kiểm chứng và bổ sung bối cảnh từ nguồn uy tín nếu cần thiết.'
      : '';
    currentUserMsg = `Hãy tóm tắt các điểm chính cốt lõi, mục tiêu/kết luận và các lưu ý quan trọng của tài liệu bằng tiếng Việt.${webClause}`;
  } else if (req.action === 'explain-selection') {
    const selected = (req.selectedText ?? '').trim();
    const webClause = useWeb
      ? ' Có thể tra cứu thêm văn bản/nguồn uy tín để làm rõ thuật ngữ hoặc căn cứ liên quan.'
      : '';
    currentUserMsg = `Hãy giải thích ngắn gọn, dễ hiểu đoạn trích sau trong ngữ cảnh của tài liệu, nêu rõ ý nghĩa chính và điểm cần lưu ý.${webClause}\n\nĐOẠN TRÍCH:\n"${selected}"`;
  } else {
    currentUserMsg =
      (req.question ?? '').trim() ||
      'Hãy nêu những điểm quan trọng nhất của tài liệu này.';
  }

  const sanitizedHistory = (req.history ?? [])
    .filter(
      (h) =>
        (h.role === 'user' || h.role === 'assistant') &&
        typeof h.content === 'string' &&
        h.content.trim().length > 0
    )
    .slice(-10)
    .map((h) => ({
      role: h.role,
      content: h.content.trim().slice(0, 2200),
    }));

  if (sanitizedHistory.length === 0) {
    return {
      system: systemPrompt,
      turns: [
        {
          role: 'user',
          content: `${currentUserMsg}${truncNote}\n\nNỘI DUNG TÀI LIỆU:\n${context}`,
        },
      ],
    };
  }

  // Put document context in Turn 1, followed by prior conversation turns, then the latest question
  const turns: AIChatTurn[] = [
    {
      role: 'user',
      content: `Đây là nội dung tài liệu tham chiếu cho cuộc hội thoại này:${truncNote}\n\n${context}`,
    },
    {
      role: 'assistant',
      content: 'Tôi đã đọc xong tài liệu. Bạn cần hỏi hay phân tích nội dung nào?',
    },
    ...sanitizedHistory,
    {
      role: 'user',
      content: currentUserMsg,
    },
  ];

  return { system: systemPrompt, turns };
}

function parseAutoFrameResponse(
  rawText: string,
  validBlockIds: Set<string>
): { answer: string; suggestedFrames: AISuggestedFrame[] } {
  const cleaned = stripThinkingTags(rawText);
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  const jsonStart = candidate.indexOf('{');
  const jsonEnd = candidate.lastIndexOf('}');

  if (jsonStart >= 0 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(candidate.slice(jsonStart, jsonEnd + 1)) as {
        summary?: unknown;
        highlights?: unknown;
      };
      const summary =
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : 'Đã tự động chọn và đóng khung các đoạn trọng tâm trong tài liệu.';
      const suggestedFrames: AISuggestedFrame[] = [];
      if (Array.isArray(parsed.highlights)) {
        for (const item of parsed.highlights) {
          if (item && typeof item === 'object') {
            const obj = item as { blockId?: unknown; reason?: unknown };
            const rawId =
              typeof obj.blockId === 'string'
                ? obj.blockId.replace(/^\[|\]$/g, '').trim()
                : '';
            if (rawId && validBlockIds.has(rawId)) {
              suggestedFrames.push({
                blockId: rawId,
                reason:
                  typeof obj.reason === 'string'
                    ? obj.reason.trim()
                    : 'Điểm chính do AI chọn',
              });
            }
          }
        }
      }
      return { answer: summary, suggestedFrames };
    } catch {
      // Fall through to returning raw text
    }
  }

  return { answer: cleaned, suggestedFrames: [] };
}

function extractGroundingSources(groundingMetadata?: {
  groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
  webSearchQueries?: string[];
}): { sources: AISourceCitation[]; searchQueries: string[] } {
  const seen = new Set<string>();
  const sources: AISourceCitation[] = [];

  for (const chunk of groundingMetadata?.groundingChunks ?? []) {
    const uri = (chunk.web?.uri ?? '').trim();
    if (!uri || seen.has(uri)) continue;
    if (!/^https?:\/\//i.test(uri)) continue;
    seen.add(uri);

    let title = (chunk.web?.title ?? '').trim();
    if (!title) {
      try {
        title = new URL(uri).hostname;
      } catch {
        title = uri;
      }
    }
    sources.push({ title, uri });
  }

  const searchQueries = (groundingMetadata?.webSearchQueries ?? [])
    .map((q) => q.trim())
    .filter(Boolean);

  return { sources, searchQueries };
}

function toGeminiContents(turns: AIChatTurn[]) {
  return turns.map((t) => ({
    role: t.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: t.content }],
  }));
}

function toOpenAIMessages(system: string, turns: AIChatTurn[]) {
  return [
    { role: 'system', content: system },
    ...turns.map((t) => ({ role: t.role, content: t.content })),
  ];
}

async function callGemini(
  model: string,
  apiKey: string,
  system: string,
  turns: AIChatTurn[],
  useGoogleSearch: boolean
): Promise<{
  text: string;
  modelUsed: string;
  sources: AISourceCitation[];
  searchQueries: string[];
}> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: system }] },
    contents: toGeminiContents(turns),
    generationConfig: { temperature: useGoogleSearch ? 0.25 : 0.15 },
  };

  if (useGoogleSearch) {
    payload.tools = [{ google_search: {} }];
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
        webSearchQueries?: string[];
      };
    }>;
    error?: { message?: string; status?: string };
  };

  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        `Gemini API (${model}) từ chối yêu cầu (${data.error?.message ?? res.status}). Kiểm tra lại GEMINI_API_KEY.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Gemini đang tạm chạm giới hạn lượt gọi (rate limit). Hãy thử đợi ít giây hoặc đổi model khác.'
      );
    }
    throw new Error(
      `Lỗi gọi Gemini (${res.status}): ${data.error?.message ?? 'Không rõ nguyên nhân'}`
    );
  }

  const candidate = data.candidates?.[0];
  const text =
    candidate?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim() ?? '';

  if (!text) {
    throw new Error('Gemini không trả về nội dung phân tích.');
  }

  const { sources, searchQueries } = useGoogleSearch
    ? extractGroundingSources(candidate?.groundingMetadata)
    : { sources: [], searchQueries: [] };

  return { text, modelUsed: model, sources, searchQueries };
}

async function streamGemini(
  model: string,
  apiKey: string,
  system: string,
  turns: AIChatTurn[],
  useGoogleSearch: boolean,
  onDelta: (chunk: string) => void
): Promise<{
  text: string;
  modelUsed: string;
  sources: AISourceCitation[];
  searchQueries: string[];
}> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const payload: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: system }] },
    contents: toGeminiContents(turns),
    generationConfig: { temperature: useGoogleSearch ? 0.25 : 0.15 },
  };

  if (useGoogleSearch) {
    payload.tools = [{ google_search: {} }];
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok || !res.body) {
    const errData = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    if (res.status === 429) {
      throw new Error(
        'Gemini đang tạm chạm giới hạn lượt gọi (rate limit). Hãy thử đợi ít giây rồi thử lại.'
      );
    }
    throw new Error(
      `Lỗi gọi Gemini (${res.status}): ${errData.error?.message ?? 'Không rõ nguyên nhân'}`
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';
  const allSources = new Map<string, AISourceCitation>();
  const allQueries = new Set<string>();

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;

      try {
        const parsed = JSON.parse(jsonStr) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
              webSearchQueries?: string[];
            };
          }>;
        };
        const candidate = parsed.candidates?.[0];
        const delta =
          candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
        if (delta) {
          fullText += delta;
          onDelta(delta);
        }
        if (useGoogleSearch && candidate?.groundingMetadata) {
          const { sources, searchQueries } = extractGroundingSources(
            candidate.groundingMetadata
          );
          for (const s of sources) allSources.set(s.uri, s);
          for (const q of searchQueries) allQueries.add(q);
        }
      } catch {
        // Ignore partial chunk JSON
      }
    }
  }

  if (!fullText.trim()) {
    throw new Error('Gemini không trả về nội dung phân tích.');
  }

  return {
    text: fullText.trim(),
    modelUsed: model,
    sources: Array.from(allSources.values()),
    searchQueries: Array.from(allQueries.values()),
  };
}

class ThinkTagStreamFilter {
  private insideThink = false;
  private carry = '';

  push(chunk: string): string {
    const input = this.carry + chunk;
    this.carry = '';
    let out = '';
    let idx = 0;

    while (idx < input.length) {
      if (!this.insideThink) {
        const openIdx = input.indexOf('<think>', idx);
        if (openIdx === -1) {
          // Hold back trailing partial "<think"
          const partial = input.lastIndexOf('<');
          if (partial >= idx && '<think>'.startsWith(input.slice(partial))) {
            out += input.slice(idx, partial);
            this.carry = input.slice(partial);
          } else {
            out += input.slice(idx);
          }
          break;
        }
        out += input.slice(idx, openIdx);
        this.insideThink = true;
        idx = openIdx + 7;
      } else {
        const closeIdx = input.indexOf('</think>', idx);
        if (closeIdx === -1) {
          const partial = input.lastIndexOf('<');
          if (partial >= idx && '</think>'.startsWith(input.slice(partial))) {
            this.carry = input.slice(partial);
          }
          break;
        }
        this.insideThink = false;
        idx = closeIdx + 8;
      }
    }

    return out;
  }

  flush(): string {
    if (this.insideThink) return '';
    const rem = this.carry;
    this.carry = '';
    return rem;
  }
}

async function callOpenAICompatible(opts: {
  endpoint: string;
  apiKey: string;
  model: string;
  envVarName: string;
  providerLabel: string;
  extraHeaders?: Record<string, string>;
  system: string;
  turns: AIChatTurn[];
}): Promise<{
  text: string;
  modelUsed: string;
  sources: AISourceCitation[];
  searchQueries: string[];
}> {
  const res = await fetch(opts.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
      ...(opts.extraHeaders ?? {}),
    },
    body: JSON.stringify({
      model: opts.model,
      messages: toOpenAIMessages(opts.system, opts.turns),
      temperature: 0.2,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `${opts.providerLabel} từ chối API key (${data.error?.message ?? res.status}). Kiểm tra lại ${opts.envVarName}.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        `${opts.providerLabel} đang tạm chạm giới hạn lượt gọi miễn phí. Hãy thử lại sau hoặc đổi model khác.`
      );
    }
    throw new Error(
      `Lỗi ${opts.providerLabel} (${res.status}): ${data.error?.message ?? 'Không rõ nguyên nhân'}`
    );
  }

  const text = stripThinkingTags(data.choices?.[0]?.message?.content ?? '');
  if (!text) {
    throw new Error(`${opts.providerLabel} không trả về nội dung.`);
  }

  return {
    text,
    modelUsed: data.model || opts.model,
    sources: [],
    searchQueries: [],
  };
}

async function streamOpenAICompatible(opts: {
  endpoint: string;
  apiKey: string;
  model: string;
  envVarName: string;
  providerLabel: string;
  extraHeaders?: Record<string, string>;
  system: string;
  turns: AIChatTurn[];
  onDelta: (chunk: string) => void;
}): Promise<{
  text: string;
  modelUsed: string;
  sources: AISourceCitation[];
  searchQueries: string[];
}> {
  const res = await fetch(opts.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
      ...(opts.extraHeaders ?? {}),
    },
    body: JSON.stringify({
      model: opts.model,
      stream: true,
      messages: toOpenAIMessages(opts.system, opts.turns),
      temperature: 0.2,
    }),
  });

  if (!res.ok || !res.body) {
    const errData = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(
      `Lỗi ${opts.providerLabel} (${res.status}): ${errData.error?.message ?? 'Không rõ nguyên nhân'}`
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const filter = new ThinkTagStreamFilter();
  let buffer = '';
  let fullText = '';
  let modelUsed = opts.model;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(jsonStr) as {
          model?: string;
          choices?: Array<{ delta?: { content?: string } }>;
        };
        if (parsed.model) modelUsed = parsed.model;
        const rawDelta = parsed.choices?.[0]?.delta?.content ?? '';
        if (rawDelta) {
          const cleanDelta = filter.push(rawDelta);
          if (cleanDelta) {
            fullText += cleanDelta;
            opts.onDelta(cleanDelta);
          }
        }
      } catch {
        // Ignore partial chunk
      }
    }
  }

  const tail = filter.flush();
  if (tail) {
    fullText += tail;
    opts.onDelta(tail);
  }

  if (!fullText.trim()) {
    throw new Error(`${opts.providerLabel} không trả về nội dung.`);
  }

  return { text: fullText.trim(), modelUsed, sources: [], searchQueries: [] };
}

async function callOllamaLocal(
  system: string,
  turns: AIChatTurn[],
  onDelta?: (chunk: string) => void
): Promise<{
  text: string;
  modelUsed: string;
  sources: AISourceCitation[];
  searchQueries: string[];
}> {
  const baseUrl = (process.env.OLLAMA_URL?.trim() || 'http://localhost:11434').replace(/\/+$/, '');
  const model = process.env.OLLAMA_MODEL?.trim() || 'qwen3:8b';
  const streaming = Boolean(onDelta);

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: streaming,
        messages: toOpenAIMessages(system, turns),
      }),
    });
  } catch {
    throw new Error(
      `Không kết nối được Ollama tại ${baseUrl}. Hãy đảm bảo Ollama đang chạy trên máy (lệnh: ollama run ${model}).`
    );
  }

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      `Lỗi Ollama (${res.status}): ${data.error ?? `Hãy kiểm tra đã tải model "${model}" bằng lệnh: ollama pull ${model}`}`
    );
  }

  if (!streaming || !res.body) {
    const data = (await res.json().catch(() => ({}))) as {
      message?: { content?: string };
    };
    const text = stripThinkingTags(data.message?.content ?? '');
    if (!text) throw new Error('Ollama không trả về nội dung.');
    return { text, modelUsed: `ollama/${model}`, sources: [], searchQueries: [] };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const filter = new ThinkTagStreamFilter();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      try {
        const parsed = JSON.parse(line) as { message?: { content?: string } };
        const rawDelta = parsed.message?.content ?? '';
        if (rawDelta) {
          const clean = filter.push(rawDelta);
          if (clean) {
            fullText += clean;
            onDelta?.(clean);
          }
        }
      } catch {
        // Ignore partial line
      }
    }
  }

  const tail = filter.flush();
  if (tail) {
    fullText += tail;
    onDelta?.(tail);
  }

  if (!fullText.trim()) throw new Error('Ollama không trả về nội dung.');
  return { text: fullText.trim(), modelUsed: `ollama/${model}`, sources: [], searchQueries: [] };
}

function prepareAnalysis(req: AIAnalyzeRequest) {
  reloadLocalEnv();

  const providerId = normalizeProviderId(req.provider);
  const meta = PROVIDER_DEFS.find((p) => p.id === providerId) ?? PROVIDER_DEFS[0];

  const groundingMode: AIGroundingMode =
    req.action === 'auto-frame'
      ? 'internal-only'
      : req.groundingMode === 'with-web-sources'
        ? 'with-web-sources'
        : 'internal-only';

  const docList =
    Array.isArray(req.documents) && req.documents.length > 0
      ? req.documents
      : [req.document];

  const { context, validBlockIds, truncated } = buildMultiDocumentContext(
    docList,
    meta.maxChars
  );

  const { system, turns } = buildConversationPayload(
    req,
    groundingMode,
    meta.supportsWebSearch,
    context,
    docList.length,
    truncated
  );

  const useGoogleSearch =
    groundingMode === 'with-web-sources' && meta.supportsWebSearch;

  return { providerId, meta, groundingMode, validBlockIds, system, turns, useGoogleSearch };
}

export async function analyzeWithAI(
  req: AIAnalyzeRequest
): Promise<AIAnalyzeResponse> {
  const {
    providerId,
    meta,
    groundingMode,
    validBlockIds,
    system,
    turns,
    useGoogleSearch,
  } = prepareAnalysis(req);

  let rawResult: {
    text: string;
    modelUsed: string;
    sources: AISourceCitation[];
    searchQueries: string[];
  };

  if (
    providerId === 'gemini-3.8-flash' ||
    providerId === 'gemini-4-hydrogen' ||
    providerId === 'gemini-3.5-flash-lite'
  ) {
    const apiKey = requireKeyOrThrow(providerId);
    rawResult = await callGemini(meta.modelName, apiKey, system, turns, useGoogleSearch);
  } else if (providerId === 'ollama-local') {
    rawResult = await callOllamaLocal(system, turns);
  } else {
    const apiKey = requireKeyOrThrow(providerId);
    const isOpenRouter =
      providerId === 'openrouter-free' ||
      providerId === 'openrouter-nemotron-ultra';
    rawResult = await callOpenAICompatible({
      endpoint: meta.endpoint!,
      apiKey,
      model: meta.modelName,
      envVarName: meta.envVarName,
      providerLabel: meta.label,
      extraHeaders: isOpenRouter
        ? {
            'HTTP-Referer': 'http://localhost:5173',
            'X-Title': 'DocLens Reader',
          }
        : undefined,
      system,
      turns,
    });
  }

  if (req.action === 'auto-frame') {
    const parsed = parseAutoFrameResponse(rawResult.text, validBlockIds);
    return {
      answer: parsed.answer,
      suggestedFrames: parsed.suggestedFrames,
      sources: [],
      searchQueries: [],
      groundingMode,
      modelUsed: rawResult.modelUsed,
      provider: providerId,
    };
  }

  return {
    answer: rawResult.text,
    sources: rawResult.sources,
    searchQueries: rawResult.searchQueries,
    groundingMode,
    modelUsed: rawResult.modelUsed,
    provider: providerId,
  };
}

export async function analyzeWithAIStream(
  req: AIAnalyzeRequest,
  onDelta: (chunk: string) => void
): Promise<AIAnalyzeResponse> {
  if (req.action === 'auto-frame') {
    const res = await analyzeWithAI(req);
    onDelta(res.answer);
    return res;
  }

  const {
    providerId,
    meta,
    groundingMode,
    system,
    turns,
    useGoogleSearch,
  } = prepareAnalysis(req);

  let rawResult: {
    text: string;
    modelUsed: string;
    sources: AISourceCitation[];
    searchQueries: string[];
  };

  if (
    providerId === 'gemini-3.8-flash' ||
    providerId === 'gemini-4-hydrogen' ||
    providerId === 'gemini-3.5-flash-lite'
  ) {
    const apiKey = requireKeyOrThrow(providerId);
    rawResult = await streamGemini(
      meta.modelName,
      apiKey,
      system,
      turns,
      useGoogleSearch,
      onDelta
    );
  } else if (providerId === 'ollama-local') {
    rawResult = await callOllamaLocal(system, turns, onDelta);
  } else {
    const apiKey = requireKeyOrThrow(providerId);
    const isOpenRouter =
      providerId === 'openrouter-free' ||
      providerId === 'openrouter-nemotron-ultra';
    rawResult = await streamOpenAICompatible({
      endpoint: meta.endpoint!,
      apiKey,
      model: meta.modelName,
      envVarName: meta.envVarName,
      providerLabel: meta.label,
      extraHeaders: isOpenRouter
        ? {
            'HTTP-Referer': 'http://localhost:5173',
            'X-Title': 'DocLens Reader',
          }
        : undefined,
      system,
      turns,
      onDelta,
    });
  }

  return {
    answer: rawResult.text,
    sources: rawResult.sources,
    searchQueries: rawResult.searchQueries,
    groundingMode,
    modelUsed: rawResult.modelUsed,
    provider: providerId,
  };
}
