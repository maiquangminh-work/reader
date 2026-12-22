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

export interface AIAnalyzeRequest {
  provider?: AIProviderId | string;
  groundingMode?: AIGroundingMode;
  action: AIActionType;
  question?: string;
  selectedText?: string;
  document: {
    fileName: string;
    blocks: AIDocumentBlockInput[];
  };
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
    // Do not overwrite externally provided environment variables (e.g. Vercel dashboard)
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
    `Chưa điền ${envName} trong file .env (thư mục reader/.env). Hãy mở file .env, dán key miễn phí và lưu lại rồi bấm làm mới — không cần khởi động lại.`
  );
}

function stripThinkingTags(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function buildDocumentContext(
  fileName: string,
  blocks: AIDocumentBlockInput[],
  maxChars: number
): { context: string; validBlockIds: Set<string>; truncated: boolean } {
  const lines: string[] = [];
  const validBlockIds = new Set<string>();
  let totalChars = 0;
  let truncated = false;

  for (const blk of blocks) {
    if (blk.kind === 'page-break') continue;
    let text = (blk.text ?? '').trim();
    if (!text && blk.rows && blk.rows.length > 0) {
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
        validBlockIds.add(blk.id);
      }
      truncated = true;
      break;
    }

    lines.push(entry);
    validBlockIds.add(blk.id);
    totalChars += entry.length + 2;
  }

  return {
    context: `Tên tài liệu: ${fileName}\n\n${lines.join('\n\n')}`,
    validBlockIds,
    truncated,
  };
}

function buildPrompts(
  req: AIAnalyzeRequest,
  groundingMode: AIGroundingMode,
  supportsWebSearch: boolean,
  context: string,
  truncated: boolean
): { system: string; userPrompt: string } {
  const truncNote = truncated
    ? '\n(Lưu ý: Tài liệu rất dài nên nội dung gửi phân tích đã được rút gọn phần đầu.)'
    : '';

  if (req.action === 'auto-frame') {
    return {
      system:
        'Bạn là chuyên gia phân tích tài liệu. Nhiệm vụ: chọn ra 3 đến 8 đoạn quan trọng nhất (dựa vào mã đoạn [blk-X] có trong tài liệu tải lên) để đóng khung highlight cho người đọc. CHỈ dựa vào nội dung tài liệu. BẮT BUỘC chỉ trả về JSON hợp lệ theo đúng schema, không giải thích ngoài JSON: {"summary":"tóm tắt ngắn 2-3 câu bằng tiếng Việt","highlights":[{"blockId":"blk-X","reason":"lý do ngắn gọn dưới 20 từ"}]}',
      userPrompt: `Hãy phân tích tài liệu sau và chọn các đoạn cốt lõi nhất cần đóng khung highlight.${truncNote}\n\n${context}`,
    };
  }

  const useWeb = groundingMode === 'with-web-sources';
  const systemPrompt = useWeb
    ? [
        'Bạn là trợ lý nghiên cứu và đọc hiểu tài liệu tiếng Việt.',
        supportsWebSearch
          ? 'Tài liệu tải lên là nguồn ngữ cảnh chính; bạn được phép sử dụng Google Search để tra cứu và đối chiếu thêm các nguồn uy tín bên ngoài.'
          : 'Tài liệu tải lên là nguồn ngữ cảnh chính; hãy bổ sung bối cảnh từ kiến thức chuyên môn đáng tin cậy khi cần, và lưu ý rằng model này không tự truy cập web trực tiếp (chọn Gemini để có link trích dẫn trực tiếp).',
        'Ưu tiên nguồn chính thức như cổng thông tin chính phủ, văn bản quy phạm pháp luật, chuẩn mực nghề nghiệp hoặc tổ chức học thuật.',
        'Trình bày mạch lạc, ngắn gọn bằng tiếng Việt (ưu tiên gạch đầu dòng). Phân tách rõ phần **Từ tài liệu** và phần **Từ nguồn uy tín bên ngoài**.',
      ].join(' ')
    : [
        'Bạn là trợ lý đọc hiểu tài liệu tiếng Việt hoạt động nghiêm ngặt ở chế độ NỘI BỘ TÀI LIỆU.',
        'CHỈ được trả lời dựa trên thông tin xuất hiện trực tiếp trong nội dung tài liệu tải lên. Tuyệt đối KHÔNG sử dụng kiến thức bên ngoài hay suy diễn thêm ngoài văn bản.',
        'Nếu tài liệu không đề cập hoặc không đủ căn cứ để trả lời, hãy nêu rõ: "Tài liệu tải lên không đề cập đến thông tin này." và gợi ý người dùng bật chế độ "Kèm nguồn uy tín" nếu cần tra cứu thêm bên ngoài.',
        'Trả lời trực tiếp vào trọng tâm, ngắn gọn, dùng gạch đầu dòng rõ ràng, dễ đọc.',
      ].join(' ');

  if (req.action === 'summarize') {
    const webClause = useWeb
      ? ' Đồng thời kiểm chứng và bổ sung bối cảnh từ nguồn uy tín nếu cần thiết.'
      : '';
    return {
      system: systemPrompt,
      userPrompt: `Hãy tóm tắt các điểm chính cốt lõi, mục tiêu/kết luận và các lưu ý quan trọng của tài liệu sau bằng tiếng Việt.${webClause}${truncNote}\n\n${context}`,
    };
  }

  if (req.action === 'explain-selection') {
    const selected = (req.selectedText ?? '').trim();
    const webClause = useWeb
      ? ' Có thể tra cứu thêm văn bản/nguồn uy tín để làm rõ thuật ngữ hoặc căn cứ liên quan.'
      : '';
    return {
      system: systemPrompt,
      userPrompt: `Hãy giải thích ngắn gọn, dễ hiểu đoạn trích sau trong ngữ cảnh của tài liệu, nêu rõ ý nghĩa chính và điểm cần lưu ý.${webClause}${truncNote}\n\nĐOẠN TRÍCH:\n"${selected}"\n\nNGỮ CẢNH TÀI LIỆU:\n${context}`,
    };
  }

  const q =
    (req.question ?? '').trim() ||
    'Hãy nêu những điểm quan trọng nhất của tài liệu này.';
  return {
    system: systemPrompt,
    userPrompt: `Câu hỏi của người đọc: ${q}${truncNote}\n\nNỘI DUNG TÀI LIỆU:\n${context}`,
  };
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

async function callGemini(
  model: string,
  apiKey: string,
  system: string,
  userPrompt: string,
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
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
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
        `Gemini API (${model}) từ chối yêu cầu (${data.error?.message ?? res.status}). Kiểm tra lại GEMINI_API_KEY trong file .env.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Gemini đang tạm chạm giới hạn lượt gọi (rate limit). Hãy thử đợi ít giây hoặc chuyển sang model miễn phí khác.'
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

async function callOpenAICompatible(opts: {
  endpoint: string;
  apiKey: string;
  model: string;
  envVarName: string;
  providerLabel: string;
  extraHeaders?: Record<string, string>;
  system: string;
  userPrompt: string;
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
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.userPrompt },
      ],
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
        `${opts.providerLabel} từ chối API key (${data.error?.message ?? res.status}). Kiểm tra lại ${opts.envVarName} trong file .env.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        `${opts.providerLabel} đang tạm chạm giới hạn lượt gọi miễn phí. Hãy thử lại sau hoặc chuyển sang provider free khác.`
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

async function callOllamaLocal(
  system: string,
  userPrompt: string
): Promise<{
  text: string;
  modelUsed: string;
  sources: AISourceCitation[];
  searchQueries: string[];
}> {
  const baseUrl = (process.env.OLLAMA_URL?.trim() || 'http://localhost:11434').replace(/\/+$/, '');
  const model = process.env.OLLAMA_MODEL?.trim() || 'qwen3:8b';

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
  } catch {
    throw new Error(
      `Không kết nối được Ollama tại ${baseUrl}. Hãy đảm bảo Ollama đang chạy trên máy (lệnh: ollama run ${model}).`
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    message?: { content?: string };
    error?: string;
  };

  if (!res.ok) {
    throw new Error(
      `Lỗi Ollama (${res.status}): ${data.error ?? `Hãy kiểm tra đã tải model "${model}" bằng lệnh: ollama pull ${model}`}`
    );
  }

  const text = stripThinkingTags(data.message?.content ?? '');
  if (!text) {
    throw new Error('Ollama không trả về nội dung.');
  }

  return { text, modelUsed: `ollama/${model}`, sources: [], searchQueries: [] };
}

export async function analyzeWithAI(
  req: AIAnalyzeRequest
): Promise<AIAnalyzeResponse> {
  reloadLocalEnv();

  const providerId = normalizeProviderId(req.provider);
  const meta = PROVIDER_DEFS.find((p) => p.id === providerId) ?? PROVIDER_DEFS[0];

  const groundingMode: AIGroundingMode =
    req.action === 'auto-frame'
      ? 'internal-only'
      : req.groundingMode === 'with-web-sources'
        ? 'with-web-sources'
        : 'internal-only';

  const { context, validBlockIds, truncated } = buildDocumentContext(
    req.document.fileName,
    req.document.blocks,
    meta.maxChars
  );

  const { system, userPrompt } = buildPrompts(
    req,
    groundingMode,
    meta.supportsWebSearch,
    context,
    truncated
  );

  const useGoogleSearch =
    groundingMode === 'with-web-sources' && meta.supportsWebSearch;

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
    rawResult = await callGemini(
      meta.modelName,
      apiKey,
      system,
      userPrompt,
      useGoogleSearch
    );
  } else if (providerId === 'ollama-local') {
    rawResult = await callOllamaLocal(system, userPrompt);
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
      userPrompt,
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
