export type AIProviderId =
  | 'gemini-free'
  | 'openrouter-deepseek'
  | 'openrouter-llama'
  | 'ollama-local';

export type AIActionType =
  | 'summarize'
  | 'auto-frame'
  | 'explain-selection'
  | 'ask';

export interface AIProviderInfo {
  id: AIProviderId;
  label: string;
  modelName: string;
  tier: 'free';
  tierLabel: string;
  description: string;
  requiresKey: boolean;
  envKeySet: boolean;
  keyUrl?: string;
  keyUrlLabel?: string;
}

export interface AIDocumentBlockInput {
  id: string;
  kind: string;
  text: string;
  rows?: string[][];
}

export interface AIAnalyzeRequest {
  provider: AIProviderId;
  apiKey?: string;
  ollamaModel?: string;
  ollamaUrl?: string;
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

export interface AIAnalyzeResponse {
  answer: string;
  suggestedFrames?: AISuggestedFrame[];
  modelUsed: string;
  provider: AIProviderId;
}

const PROVIDER_META: Array<Omit<AIProviderInfo, 'envKeySet'>> = [
  {
    id: 'gemini-free',
    label: 'Gemini 2.5 Flash',
    modelName: 'gemini-2.5-flash',
    tier: 'free',
    tierLabel: 'Miễn phí · Khuyên dùng',
    description: 'Mạnh nhất bản miễn phí cho tài liệu tiếng Việt dài (ngữ cảnh 1M token).',
    requiresKey: true,
    keyUrl: 'https://aistudio.google.com/apikey',
    keyUrlLabel: 'Lấy key Gemini miễn phí',
  },
  {
    id: 'openrouter-deepseek',
    label: 'DeepSeek R1',
    modelName: 'deepseek/deepseek-r1:free',
    tier: 'free',
    tierLabel: 'Miễn phí · OpenRouter',
    description: 'Suy luận logic sâu sắc, phù hợp phân tích chuẩn mực và rủi ro.',
    requiresKey: true,
    keyUrl: 'https://openrouter.ai/keys',
    keyUrlLabel: 'Lấy key OpenRouter miễn phí',
  },
  {
    id: 'openrouter-llama',
    label: 'Llama 3.3 70B',
    modelName: 'meta-llama/llama-3.3-70b-instruct:free',
    tier: 'free',
    tierLabel: 'Miễn phí · OpenRouter',
    description: 'Tóm tắt nhanh, hành văn tiếng Việt tự nhiên và mạch lạc.',
    requiresKey: true,
    keyUrl: 'https://openrouter.ai/keys',
    keyUrlLabel: 'Lấy key OpenRouter miễn phí',
  },
  {
    id: 'ollama-local',
    label: 'Ollama Local',
    modelName: 'qwen2.5:7b',
    tier: 'free',
    tierLabel: 'Miễn phí · Offline',
    description: 'Chạy cục bộ trên máy tính, bảo mật tuyệt đối, không cần key.',
    requiresKey: false,
  },
];

function getEnvKeyForProvider(provider: AIProviderId): string | undefined {
  if (provider === 'gemini-free') {
    return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || undefined;
  }
  if (provider === 'openrouter-deepseek' || provider === 'openrouter-llama') {
    return process.env.OPENROUTER_API_KEY || undefined;
  }
  return undefined;
}

export function listAIProviders(): AIProviderInfo[] {
  return PROVIDER_META.map((p) => ({
    ...p,
    envKeySet: Boolean(getEnvKeyForProvider(p.id)),
  }));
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
    let text = (blk.text ?? '').trim();
    if (!text && blk.rows && blk.rows.length > 0) {
      text = blk.rows
        .slice(0, 20)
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
  context: string,
  truncated: boolean
): { system: string; userPrompt: string } {
  const truncNote = truncated
    ? '\n(Lưu ý: Tài liệu rất dài nên nội dung gửi phân tích đã được rút gọn phần đầu.)'
    : '';

  if (req.action === 'auto-frame') {
    return {
      system:
        'Bạn là chuyên gia phân tích tài liệu. Nhiệm vụ: chọn ra 3 đến 8 đoạn quan trọng nhất (dựa vào mã đoạn [blk-X] có trong tài liệu) để đóng khung highlight cho người đọc. BẮT BUỘC chỉ trả về JSON hợp lệ theo đúng schema, không giải thích ngoài JSON: {"summary":"tóm tắt ngắn 2-3 câu bằng tiếng Việt","highlights":[{"blockId":"blk-X","reason":"lý do ngắn gọn dưới 20 từ"}]}',
      userPrompt: `Hãy phân tích tài liệu sau và chọn các đoạn cốt lõi nhất cần đóng khung highlight.${truncNote}\n\n${context}`,
    };
  }

  const baseSystem =
    'Bạn là trợ lý đọc hiểu và phân tích tài liệu tiếng Việt tối giản, rõ ràng và súc tích. Trả lời trực tiếp vào trọng tâm, ưu tiên gạch đầu dòng ngắn gọn, dễ quét mắt. Chỉ dựa trên nội dung tài liệu được cung cấp.';

  if (req.action === 'summarize') {
    return {
      system: baseSystem,
      userPrompt: `Hãy tóm tắt các điểm chính cốt lõi, kết luận/mục tiêu và các lưu ý quan trọng của tài liệu sau bằng tiếng Việt.${truncNote}\n\n${context}`,
    };
  }

  if (req.action === 'explain-selection') {
    const selected = (req.selectedText ?? '').trim();
    return {
      system: baseSystem,
      userPrompt: `Hãy giải thích ngắn gọn, dễ hiểu đoạn trích sau trong ngữ cảnh của tài liệu, nêu rõ ý nghĩa chính và điểm cần lưu ý:${truncNote}\n\nĐOẠN TRÍCH:\n"${selected}"\n\nNGỮ CẢNH TÀI LIỆU:\n${context}`,
    };
  }

  const q = (req.question ?? '').trim() || 'Hãy nêu những điểm quan trọng nhất của tài liệu này.';
  return {
    system: baseSystem,
    userPrompt: `Câu hỏi của người đọc: ${q}${truncNote}\n\nNỘI DUNG TÀI LIỆU:\n${context}`,
  };
}

function stripThinkingTags(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function parseAutoFrameResponse(
  rawText: string,
  validBlockIds: Set<string>
): { answer: string; suggestedFrames: AISuggestedFrame[] } {
  const cleaned = stripThinkingTags(rawText);
  // Strip markdown code fences if present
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
            const rawId = typeof obj.blockId === 'string' ? obj.blockId.replace(/^\[|\]$/g, '').trim() : '';
            if (rawId && validBlockIds.has(rawId)) {
              suggestedFrames.push({
                blockId: rawId,
                reason: typeof obj.reason === 'string' ? obj.reason.trim() : 'Điểm chính do AI chọn',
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

function requireKeyOrThrow(provider: AIProviderId, userKey?: string): string {
  const key = (userKey ?? '').trim() || getEnvKeyForProvider(provider);
  if (key) return key;

  const meta = PROVIDER_META.find((p) => p.id === provider);
  if (provider === 'gemini-free') {
    throw new Error(
      'Chưa có Gemini API key. Hãy mở phần Cài đặt (biểu tượng bánh răng) trong ngăn AI để dán key miễn phí lấy tại https://aistudio.google.com/apikey'
    );
  }
  if (provider === 'openrouter-deepseek' || provider === 'openrouter-llama') {
    throw new Error(
      `Chưa có OpenRouter API key cho ${meta?.label ?? provider}. Hãy dán key miễn phí lấy tại https://openrouter.ai/keys vào phần Cài đặt trong ngăn AI.`
    );
  }
  throw new Error(
    `Provider ${meta?.label ?? provider} cần API key miễn phí để sử dụng.`
  );
}

async function callGeminiFree(
  apiKey: string,
  system: string,
  userPrompt: string
): Promise<{ text: string; modelUsed: string }> {
  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.2 },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string; status?: string };
  };

  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        `Gemini API key không hợp lệ hoặc bị từ chối (${data.error?.message ?? res.status}). Kiểm tra lại key tại https://aistudio.google.com/apikey`
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Gemini miễn phí đang tạm chạm giới hạn lượt gọi (rate limit). Vui lòng đợi ít giây rồi thử lại.'
      );
    }
    throw new Error(`Lỗi gọi Gemini (${res.status}): ${data.error?.message ?? 'Không rõ nguyên nhân'}`);
  }

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim() ?? '';

  if (!text) {
    throw new Error('Gemini không trả về nội dung phân tích.');
  }

  return { text, modelUsed: model };
}

async function callOpenRouter(
  apiKey: string,
  model: string,
  system: string,
  userPrompt: string
): Promise<{ text: string; modelUsed: string }> {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'Minimal Document Reader',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `OpenRouter API key không hợp lệ (${data.error?.message ?? res.status}). Kiểm tra lại key tại https://openrouter.ai/keys`
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Model miễn phí trên OpenRouter đang quá tải / chạm giới hạn. Hãy thử lại sau hoặc chuyển sang Gemini 2.5 Flash.'
      );
    }
    throw new Error(`Lỗi OpenRouter (${res.status}): ${data.error?.message ?? 'Không rõ nguyên nhân'}`);
  }

  const text = stripThinkingTags(data.choices?.[0]?.message?.content ?? '');
  if (!text) {
    throw new Error('OpenRouter không trả về nội dung.');
  }

  return { text, modelUsed: model };
}

async function callOllamaLocal(
  ollamaUrl: string | undefined,
  ollamaModel: string | undefined,
  system: string,
  userPrompt: string
): Promise<{ text: string; modelUsed: string }> {
  const baseUrl = (ollamaUrl?.trim() || 'http://localhost:11434').replace(/\/+$/, '');
  const model = ollamaModel?.trim() || 'qwen2.5:7b';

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

  return { text, modelUsed: `ollama/${model}` };
}

export async function analyzeWithAI(req: AIAnalyzeRequest): Promise<AIAnalyzeResponse> {
  const maxChars = req.provider === 'gemini-free' ? 120_000 : 45_000;

  const { context, validBlockIds, truncated } = buildDocumentContext(
    req.document.fileName,
    req.document.blocks,
    maxChars
  );

  const { system, userPrompt } = buildPrompts(req, context, truncated);

  let rawResult: { text: string; modelUsed: string };

  switch (req.provider) {
    case 'gemini-free': {
      const apiKey = requireKeyOrThrow('gemini-free', req.apiKey);
      rawResult = await callGeminiFree(apiKey, system, userPrompt);
      break;
    }
    case 'openrouter-deepseek': {
      const apiKey = requireKeyOrThrow('openrouter-deepseek', req.apiKey);
      rawResult = await callOpenRouter(
        apiKey,
        'deepseek/deepseek-r1:free',
        system,
        userPrompt
      );
      break;
    }
    case 'openrouter-llama': {
      const apiKey = requireKeyOrThrow('openrouter-llama', req.apiKey);
      rawResult = await callOpenRouter(
        apiKey,
        'meta-llama/llama-3.3-70b-instruct:free',
        system,
        userPrompt
      );
      break;
    }
    case 'ollama-local': {
      rawResult = await callOllamaLocal(req.ollamaUrl, req.ollamaModel, system, userPrompt);
      break;
    }
    default: {
      throw new Error(`Provider không được hỗ trợ: ${String(req.provider)}`);
    }
  }

  if (req.action === 'auto-frame') {
    const parsed = parseAutoFrameResponse(rawResult.text, validBlockIds);
    return {
      answer: parsed.answer,
      suggestedFrames: parsed.suggestedFrames,
      modelUsed: rawResult.modelUsed,
      provider: req.provider,
    };
  }

  return {
    answer: rawResult.text,
    modelUsed: rawResult.modelUsed,
    provider: req.provider,
  };
}
