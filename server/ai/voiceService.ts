import { reloadLocalEnv } from './aiService.ts';

export interface VoiceModelConfigInput {
  name: string;
  systemPrompt: string;
  knowledge?: string;
  examples?: Array<{ input: string; output: string }>;
  voiceSamples?: Array<{ transcript: string; label: string }>;
}

export interface VoiceChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface VoiceChatRequest {
  message: string;
  history?: VoiceChatTurn[];
  modelConfig: VoiceModelConfigInput;
  allowActions?: boolean;
  todayKey: string;
}

export type VoiceActionPayload =
  | {
      type: 'create_task';
      title: string;
      dueDate?: string;
      priority?: 'low' | 'medium' | 'high' | 'urgent';
      notes?: string;
    }
  | {
      type: 'create_event';
      title: string;
      dateKey: string;
      startTime: string;
      endTime: string;
      notes?: string;
    };

export interface VoiceChatResponse {
  reply: string;
  intent: 'chat' | 'create_task' | 'create_event';
  action?: VoiceActionPayload;
  modelUsed: string;
}

function getGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

function getGroqKey(): string {
  return (process.env.GROQ_API_KEY || '').trim();
}

function getOpenRouterKey(): string {
  return (process.env.OPENROUTER_API_KEY || '').trim();
}

function getMistralKey(): string {
  return (process.env.MISTRAL_API_KEY || '').trim();
}

function stripThinking(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

export async function transcribeAudioBuffer(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<{ transcript: string; engine: string }> {
  reloadLocalEnv();

  const groqKey = getGroqKey();
  const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim();

  // 1. Prefer Groq Whisper Large v3 Turbo (ultra-fast, excellent Vietnamese STT)
  if (groqKey) {
    const form = new FormData();
    const uint8 = new Uint8Array(buffer);
    form.append('file', new Blob([uint8], { type: cleanMime }), fileName);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('language', 'vi');
    form.append('response_format', 'json');

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    });

    if (res.ok) {
      const data = (await res.json()) as { text?: string };
      const transcript = (data.text ?? '').trim();
      if (transcript) {
        return { transcript, engine: 'whisper-large-v3-turbo (Groq)' };
      }
    }
  }

  // 2. Fallback to Gemini multimodal audio transcription
  const geminiKey = getGeminiKey();
  if (geminiKey) {
    const model = 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Hãy chép lại CHÍNH XÁC từng từ tiếng Việt (hoặc ngoại ngữ nếu có) trong đoạn ghi âm này. Chỉ trả về văn bản lời nói thuần túy, không thêm giải thích hay dấu ngoặc kép.',
              },
              {
                inline_data: {
                  mime_type: cleanMime,
                  data: buffer.toString('base64'),
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0 },
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      throw new Error(
        `Không thể nhận diện giọng nói (${data.error?.message ?? res.status}).`
      );
    }

    const transcript =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';

    if (transcript) {
      return { transcript, engine: `${model} (Gemini Audio)` };
    }
    throw new Error('Không nghe rõ nội dung trong đoạn ghi âm.');
  }

  throw new Error(
    'Máy chủ chưa có engine chuyển giọng nói (cần GROQ_API_KEY hoặc GEMINI_API_KEY).'
  );
}

function buildTrainedSystemPrompt(req: VoiceChatRequest): string {
  const { modelConfig, allowActions, todayKey } = req;
  const sections: string[] = [
    `Bạn là trợ lý cá nhân tên "${modelConfig.name}". Hôm nay là ngày ${todayKey} (múi giờ Asia/Ho_Chi_Minh).`,
    modelConfig.systemPrompt.trim() ||
      'Trả lời ngắn gọn, tự nhiên, hữu ích bằng tiếng Việt.',
  ];

  if (modelConfig.knowledge?.trim()) {
    sections.push(`TRI THỨC & QUY TẮC RIÊNG ĐÃ NẠP:\n${modelConfig.knowledge.trim()}`);
  }

  if (modelConfig.voiceSamples && modelConfig.voiceSamples.length > 0) {
    const sampleLines = modelConfig.voiceSamples
      .slice(-20)
      .map((s) => `- "${s.transcript}" => nhãn/ý định: ${s.label}`)
      .join('\n');
    sections.push(
      `MẪU CÂU GIỌNG NÓI ĐÃ GÁN NHÃN (học cách hiểu ý người dùng):\n${sampleLines}`
    );
  }

  if (modelConfig.examples && modelConfig.examples.length > 0) {
    const exLines = modelConfig.examples
      .slice(-20)
      .map((ex, i) => `Ví dụ ${i + 1}:\nNgười dùng: ${ex.input}\nTrả lời chuẩn: ${ex.output}`)
      .join('\n\n');
    sections.push(
      `VÍ DỤ HUẤN LUYỆN (bám sát văn phong và cách trả lời này):\n${exLines}`
    );
  }

  if (allowActions) {
    sections.push(
      [
        'CHẾ ĐỘ THỰC THI LỆNH:',
        'BẮT BUỘC chỉ trả về JSON hợp lệ theo schema sau (không kèm chữ nào ngoài JSON):',
        '{"reply":"câu trả lời tự nhiên ngắn gọn bằng tiếng Việt (phù hợp đọc thành tiếng)","intent":"chat"|"create_task"|"create_event","action":{...}}',
        '- Nếu người dùng muốn tạo việc / nhắc việc / todo: intent="create_task", action={"type":"create_task","title":"tên việc ngắn gọn","dueDate":"YYYY-MM-DD hoặc để trống","priority":"low"|"medium"|"high"|"urgent","notes":"tùy chọn"}.',
        '- Nếu người dùng muốn đặt lịch / hẹn giờ / họp: intent="create_event", action={"type":"create_event","title":"tên sự kiện","dateKey":"YYYY-MM-DD","startTime":"HH:mm","endTime":"HH:mm","notes":"tùy chọn"}.',
        '- Nếu chỉ hỏi đáp / trò chuyện bình thường: intent="chat", bỏ trường action.',
      ].join('\n')
    );
  }

  return sections.join('\n\n');
}

function parseActionResponse(
  rawText: string,
  allowActions: boolean,
  todayKey: string
): {
  reply: string;
  intent: 'chat' | 'create_task' | 'create_event';
  action?: VoiceActionPayload;
} {
  const cleaned = stripThinking(rawText);
  if (!allowActions) {
    return { reply: cleaned, intent: 'chat' };
  }

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');

  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(candidate.slice(start, end + 1)) as {
        reply?: unknown;
        intent?: unknown;
        action?: Record<string, unknown>;
      };
      const reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'Đã ghi nhận yêu cầu của bạn.';

      if (parsed.intent === 'create_task' && parsed.action) {
        const title =
          typeof parsed.action.title === 'string'
            ? parsed.action.title.trim()
            : '';
        if (title) {
          const prio = parsed.action.priority;
          const validPrio =
            prio === 'low' ||
            prio === 'medium' ||
            prio === 'high' ||
            prio === 'urgent'
              ? prio
              : 'medium';
          const dueDate =
            typeof parsed.action.dueDate === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.action.dueDate.trim())
              ? parsed.action.dueDate.trim()
              : undefined;
          return {
            reply,
            intent: 'create_task',
            action: {
              type: 'create_task',
              title,
              dueDate,
              priority: validPrio,
              notes:
                typeof parsed.action.notes === 'string'
                  ? parsed.action.notes.trim() || undefined
                  : undefined,
            },
          };
        }
      }

      if (parsed.intent === 'create_event' && parsed.action) {
        const title =
          typeof parsed.action.title === 'string'
            ? parsed.action.title.trim()
            : '';
        if (title) {
          const dateKey =
            typeof parsed.action.dateKey === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.action.dateKey.trim())
              ? parsed.action.dateKey.trim()
              : todayKey;
          const startTime =
            typeof parsed.action.startTime === 'string' &&
            /^\d{2}:\d{2}$/.test(parsed.action.startTime.trim())
              ? parsed.action.startTime.trim()
              : '09:00';
          const endTime =
            typeof parsed.action.endTime === 'string' &&
            /^\d{2}:\d{2}$/.test(parsed.action.endTime.trim())
              ? parsed.action.endTime.trim()
              : '10:00';
          return {
            reply,
            intent: 'create_event',
            action: {
              type: 'create_event',
              title,
              dateKey,
              startTime,
              endTime,
              notes:
                typeof parsed.action.notes === 'string'
                  ? parsed.action.notes.trim() || undefined
                  : undefined,
            },
          };
        }
      }

      return { reply, intent: 'chat' };
    } catch {
      // Fall through to returning plain text
    }
  }

  return { reply: cleaned, intent: 'chat' };
}

export async function runPersonalModelChat(
  req: VoiceChatRequest
): Promise<VoiceChatResponse> {
  reloadLocalEnv();
  const allowActions = Boolean(req.allowActions);
  const system = buildTrainedSystemPrompt(req);
  const turns: VoiceChatTurn[] = [
    ...(req.history ?? []).slice(-10),
    { role: 'user', content: req.message.trim() },
  ];

  const geminiKey = getGeminiKey();
  if (geminiKey) {
    const model = 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.map((t) => ({
          role: t.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: t.content }],
        })),
        generationConfig: {
          temperature: allowActions ? 0.2 : 0.45,
        },
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(
        `Lỗi gọi Gemini (${data.error?.message ?? res.status}).`
      );
    }
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';
    const parsed = parseActionResponse(text, allowActions, req.todayKey);
    return { ...parsed, modelUsed: model };
  }

  const groqKey = getGroqKey();
  const openRouterKey = getOpenRouterKey();
  const mistralKey = getMistralKey();

  const compat = groqKey
    ? {
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        key: groqKey,
        model: 'qwen/qwen3.8-27b',
      }
    : openRouterKey
      ? {
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          key: openRouterKey,
          model: 'openrouter/free',
        }
      : mistralKey
        ? {
            endpoint: 'https://api.mistral.ai/v1/chat/completions',
            key: mistralKey,
            model: 'mistral-large-latest',
          }
        : null;

  if (!compat) {
    throw new Error(
      'Máy chủ chưa có cấu hình AI (cần GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY hoặc MISTRAL_API_KEY).'
    );
  }

  const res = await fetch(compat.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${compat.key}`,
    },
    body: JSON.stringify({
      model: compat.model,
      temperature: allowActions ? 0.2 : 0.45,
      messages: [{ role: 'system', content: system }, ...turns],
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(
      `Lỗi gọi AI (${data.error?.message ?? res.status}).`
    );
  }

  const text = data.choices?.[0]?.message?.content?.trim() ?? '';
  const parsed = parseActionResponse(text, allowActions, req.todayKey);
  return { ...parsed, modelUsed: compat.model };
}
