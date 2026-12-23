import { getAccessToken } from '../shared/auth/supabaseClient.ts';
import type {
  AIActionType,
  AIChatHistoryItem,
  AIGroundingMode,
  AIProviderId,
  AIProviderStatus,
  AISourceCitation,
  AISuggestedFrame,
  BlockFrameMark,
  FolderTreeNode,
  InlineTextMark,
  ParsedDocument,
} from '../types/document.ts';

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  const token = await getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface LibraryTreeResponse {
  rootPath: string;
  totalFiles: number;
  tree: FolderTreeNode | null;
  cloudMode?: boolean;
}

async function parseJsonSafe<T>(
  res: Response,
  fallbackMsg: string
): Promise<T & { error?: string }> {
  const raw = await res.text();
  if (!raw.trim()) {
    throw new Error(`${fallbackMsg} (HTTP ${res.status}: phản hồi trống).`);
  }
  try {
    return JSON.parse(raw) as T & { error?: string };
  } catch {
    const snippet = raw.replace(/\s+/g, ' ').trim().slice(0, 120);
    throw new Error(`${fallbackMsg} (HTTP ${res.status}: ${snippet}).`);
  }
}

export async function fetchLibraryTree(dir?: string): Promise<LibraryTreeResponse> {
  const query = dir ? `?dir=${encodeURIComponent(dir)}` : '';
  const res = await fetch(`/api/library/tree${query}`, {
    headers: await authHeaders(),
  });
  const data = await parseJsonSafe<LibraryTreeResponse>(
    res,
    'Không thể tải danh mục thư mục tài liệu.'
  );
  if (!res.ok) {
    throw new Error(data.error ?? 'Không thể tải danh mục thư mục tài liệu.');
  }
  return data;
}

export async function openLocalDocument(filePath: string): Promise<ParsedDocument> {
  const res = await fetch('/api/documents/open-local', {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ filePath }),
  });
  const data = await parseJsonSafe<{ document?: ParsedDocument }>(
    res,
    'Không thể đọc file từ máy.'
  );
  if (!res.ok || !data.document) {
    throw new Error(data.error ?? 'Không thể đọc file từ máy.');
  }
  return data.document;
}

export async function uploadDocuments(
  files: File[],
  options?: { forceVisionOcr?: boolean }
): Promise<{
  documents: ParsedDocument[];
  errors: Array<{ fileName: string; message: string }>;
}> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  const query = options?.forceVisionOcr ? '?ocr=true' : '';
  const res = await fetch(`/api/documents/upload${query}`, {
    method: 'POST',
    headers: await authHeaders(),
    body: formData,
  });
  const data = await parseJsonSafe<{
    documents?: ParsedDocument[];
    errors?: Array<{ fileName: string; message: string }>;
  }>(res, 'Tải file lên thất bại.');
  if (!res.ok) {
    throw new Error(data.error ?? 'Tải file lên thất bại.');
  }
  return {
    documents: data.documents ?? [],
    errors: data.errors ?? [],
  };
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportDocumentToWord(
  doc: ParsedDocument,
  frameMarks: BlockFrameMark[],
  inlineMarks: InlineTextMark[]
): Promise<void> {
  const res = await fetch('/api/documents/export-docx', {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      document: {
        id: doc.id,
        fileName: doc.fileName,
        extension: doc.extension,
        wordCount: doc.wordCount,
        blocks: doc.blocks,
      },
      frameMarks: frameMarks.filter((f) => f.docId === doc.id),
      inlineMarks: inlineMarks.filter((m) => m.docId === doc.id),
    }),
  });

  if (!res.ok) {
    const fallback = await parseJsonSafe<{ error?: string }>(
      res,
      'Không thể chuyển tài liệu sang Word (.docx).'
    );
    throw new Error(fallback.error ?? 'Không thể chuyển tài liệu sang Word (.docx).');
  }

  const blob = await res.blob();
  const baseName = doc.fileName.replace(/\.[^.]+$/, '') || 'tai-lieu';
  triggerBlobDownload(blob, `${baseName}.docx`);
}

export async function exportMergedDocumentsToWord(
  docs: ParsedDocument[],
  frameMarks: BlockFrameMark[],
  inlineMarks: InlineTextMark[]
): Promise<void> {
  const docIds = new Set(docs.map((d) => d.id));
  const res = await fetch('/api/documents/export-docx-merged', {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      documents: docs.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        extension: d.extension,
        wordCount: d.wordCount,
        blocks: d.blocks,
      })),
      frameMarks: frameMarks.filter((f) => docIds.has(f.docId)),
      inlineMarks: inlineMarks.filter((m) => docIds.has(m.docId)),
    }),
  });

  if (!res.ok) {
    const fallback = await parseJsonSafe<{ error?: string }>(
      res,
      'Không thể gộp tài liệu sang Word (.docx).'
    );
    throw new Error(fallback.error ?? 'Không thể gộp tài liệu sang Word (.docx).');
  }

  const blob = await res.blob();
  triggerBlobDownload(blob, `Tong-hop-${docs.length}-tai-lieu.docx`);
}

export async function fetchAIProviders(): Promise<AIProviderStatus[]> {
  const res = await fetch('/api/ai/providers', {
    headers: await authHeaders(),
  });
  const data = await parseJsonSafe<{ providers?: AIProviderStatus[] }>(
    res,
    'Không thể tải danh sách model AI.'
  );
  if (!res.ok) {
    throw new Error(data.error ?? 'Không thể tải danh sách model AI.');
  }
  return data.providers ?? [];
}

export interface AIStatusResponse {
  configured: boolean;
  providers: AIProviderStatus[];
}

export async function fetchAIStatus(): Promise<AIStatusResponse> {
  const res = await fetch('/api/ai/status', {
    headers: await authHeaders(),
  });
  const data = await parseJsonSafe<AIStatusResponse>(
    res,
    'Không thể kiểm tra trạng thái model AI.'
  );
  if (!res.ok) {
    throw new Error(data.error ?? 'Không thể kiểm tra trạng thái model AI.');
  }
  return data;
}

export interface AIAnalyzeApiResponse {
  answer: string;
  suggestedFrames?: AISuggestedFrame[];
  sources?: AISourceCitation[];
  searchQueries?: string[];
  groundingMode: AIGroundingMode;
  modelUsed: string;
  provider: AIProviderId;
}

export interface AIAnalyzeApiPayload {
  provider: AIProviderId;
  groundingMode: AIGroundingMode;
  action: AIActionType;
  question?: string;
  selectedText?: string;
  history?: AIChatHistoryItem[];
  document: {
    fileName: string;
    blocks: Array<Pick<ParsedDocument['blocks'][number], 'id' | 'kind' | 'text' | 'rows'>>;
  };
  documents?: Array<{
    fileName: string;
    blocks: Array<Pick<ParsedDocument['blocks'][number], 'id' | 'kind' | 'text' | 'rows'>>;
  }>;
}

export async function analyzeDocumentWithAI(
  payload: AIAnalyzeApiPayload
): Promise<AIAnalyzeApiResponse> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<AIAnalyzeApiResponse>(
    res,
    'Không thể phân tích tài liệu bằng AI.'
  );
  if (!res.ok) {
    throw new Error(data.error ?? 'Không thể phân tích tài liệu bằng AI.');
  }
  return data;
}

export async function streamAnalyzeDocumentWithAI(
  payload: AIAnalyzeApiPayload,
  callbacks: {
    onDelta: (chunk: string) => void;
    onDone: (res: AIAnalyzeApiResponse) => void;
    onError: (msg: string) => void;
  },
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch('/api/ai/analyze-stream', {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const err = await parseJsonSafe<{ error?: string }>(
      res,
      'Không thể kết nối luồng trả lời AI.'
    );
    callbacks.onError(err.error ?? 'Không thể kết nối luồng trả lời AI.');
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let currentEvent = 'message';
  let finished = false;

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line) {
      currentEvent = 'message';
      return;
    }
    if (line.startsWith('event:')) {
      currentEvent = line.slice(6).trim();
      return;
    }
    if (line.startsWith('data:')) {
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) return;
      try {
        const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
        if (currentEvent === 'delta' && typeof parsed.text === 'string') {
          callbacks.onDelta(parsed.text);
        } else if (currentEvent === 'done') {
          finished = true;
          callbacks.onDone(parsed as unknown as AIAnalyzeApiResponse);
        } else if (currentEvent === 'error') {
          finished = true;
          callbacks.onError(
            typeof parsed.error === 'string'
              ? parsed.error
              : 'Lỗi không xác định khi gọi AI.'
          );
        }
      } catch {
        // Ignore partial chunk
      }
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processLine(line);
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }

  if (!finished && !signal?.aborted) {
    callbacks.onError('Luồng phản hồi từ AI kết thúc sớm bất thường.');
  }
}
