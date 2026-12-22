import type {
  AIActionType,
  AIGroundingMode,
  AIProviderId,
  AIProviderStatus,
  AISourceCitation,
  AISuggestedFrame,
  BlockFrameMark,
  FolderTreeNode,
  ParsedDocument,
} from '../types/document.ts';

export interface LibraryTreeResponse {
  rootPath: string;
  totalFiles: number;
  tree: FolderTreeNode | null;
  cloudMode?: boolean;
}

async function parseJsonSafe<T>(res: Response, fallbackMsg: string): Promise<T & { error?: string }> {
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
  const res = await fetch(`/api/library/tree${query}`);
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
    headers: { 'Content-Type': 'application/json' },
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

export async function uploadDocuments(files: File[]): Promise<{
  documents: ParsedDocument[];
  errors: Array<{ fileName: string; message: string }>;
}> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  const res = await fetch('/api/documents/upload', {
    method: 'POST',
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

export async function exportDocumentToWord(
  doc: ParsedDocument,
  frameMarks: BlockFrameMark[]
): Promise<void> {
  const res = await fetch('/api/documents/export-docx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      document: {
        fileName: doc.fileName,
        extension: doc.extension,
        wordCount: doc.wordCount,
        blocks: doc.blocks,
      },
      frameMarks: frameMarks.filter((f) => f.docId === doc.id),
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseName}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchAIProviders(): Promise<AIProviderStatus[]> {
  const res = await fetch('/api/ai/providers');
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
  const res = await fetch('/api/ai/status');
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

export async function analyzeDocumentWithAI(payload: {
  provider: AIProviderId;
  groundingMode: AIGroundingMode;
  action: AIActionType;
  question?: string;
  selectedText?: string;
  document: {
    fileName: string;
    blocks: Array<Pick<ParsedDocument['blocks'][number], 'id' | 'kind' | 'text' | 'rows'>>;
  };
}): Promise<AIAnalyzeApiResponse> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
