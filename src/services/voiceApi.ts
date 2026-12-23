import { getAccessToken } from '../shared/auth/supabaseClient.ts';

export interface TranscribeResponse {
  transcript: string;
  engine: string;
}

export type VoiceAction =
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

export interface VoiceChatApiPayload {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  modelConfig: {
    name: string;
    systemPrompt: string;
    knowledge?: string;
    examples?: Array<{ input: string; output: string }>;
    voiceSamples?: Array<{ transcript: string; label: string }>;
  };
  allowActions?: boolean;
  todayKey: string;
}

export interface VoiceChatApiResponse {
  reply: string;
  intent: 'chat' | 'create_task' | 'create_event';
  action?: VoiceAction;
  modelUsed: string;
}

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  const token = await getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function guessAudioFileName(mimeType: string, fallback?: string): string {
  if (fallback) return fallback;
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'voice.m4a';
  if (lower.includes('ogg')) return 'voice.ogg';
  if (lower.includes('wav')) return 'voice.wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'voice.mp3';
  return 'voice.webm';
}

export async function transcribeAudio(
  blob: Blob,
  fileName?: string
): Promise<TranscribeResponse> {
  const form = new FormData();
  const safeName = guessAudioFileName(blob.type, fileName);
  form.append('audio', blob, safeName);

  const res = await fetch('/api/voice/transcribe', {
    method: 'POST',
    headers: await authHeaders(),
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as Partial<TranscribeResponse> & {
    error?: string;
  };
  if (!res.ok || !data.transcript) {
    throw new Error(data.error ?? 'Không thể nhận diện giọng nói.');
  }
  return {
    transcript: data.transcript,
    engine: data.engine ?? 'unknown',
  };
}

export async function sendPersonalModelChat(
  payload: VoiceChatApiPayload
): Promise<VoiceChatApiResponse> {
  const res = await fetch('/api/voice/chat', {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<VoiceChatApiResponse> & {
    error?: string;
  };
  if (!res.ok || !data.reply) {
    throw new Error(data.error ?? 'Không thể nhận phản hồi từ model AI.');
  }
  return {
    reply: data.reply,
    intent: data.intent ?? 'chat',
    action: data.action,
    modelUsed: data.modelUsed ?? 'ai',
  };
}
