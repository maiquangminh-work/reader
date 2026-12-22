import type {
  AIActionType,
  AIProviderId,
  AISuggestedFrame,
  FolderTreeNode,
  ParsedDocument,
} from '../types/document.ts';

export interface LibraryTreeResponse {
  rootPath: string;
  totalFiles: number;
  tree: FolderTreeNode | null;
}

export async function fetchLibraryTree(dir?: string): Promise<LibraryTreeResponse> {
  const query = dir ? `?dir=${encodeURIComponent(dir)}` : '';
  const res = await fetch(`/api/library/tree${query}`);
  const data = (await res.json()) as LibraryTreeResponse & { error?: string };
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
  const data = (await res.json()) as { document?: ParsedDocument; error?: string };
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
  const data = (await res.json()) as {
    documents?: ParsedDocument[];
    errors?: Array<{ fileName: string; message: string }>;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? 'Tải file lên thất bại.');
  }
  return {
    documents: data.documents ?? [],
    errors: data.errors ?? [],
  };
}

export interface AIAnalyzeApiResponse {
  answer: string;
  suggestedFrames?: AISuggestedFrame[];
  modelUsed: string;
  provider: AIProviderId;
}

export async function analyzeDocumentWithAI(payload: {
  provider: AIProviderId;
  apiKey?: string;
  ollamaModel?: string;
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
  const data = (await res.json()) as AIAnalyzeApiResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? 'Không thể phân tích tài liệu bằng AI.');
  }
  return data;
}
