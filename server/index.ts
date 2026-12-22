import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {
  BlockFrameMark,
  FolderTreeNode,
  InlineTextMark,
  ParsedDocument,
} from '../src/types/document.ts';
import { parseDocumentFromPath } from './parsers/documentParser.ts';
import {
  buildDocxBuffer,
  buildMergedDocxBuffer,
} from './exporters/docxExporter.ts';
import {
  analyzeWithAI,
  analyzeWithAIStream,
  listAIProviders,
  reloadLocalEnv,
  type AIAnalyzeRequest,
  type AIGroundingMode,
} from './ai/aiService.ts';

reloadLocalEnv();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

export const DEFAULT_CORPUS_DIR =
  'C:\\Users\\MinhMQ\\Downloads\\[PNT MATERIAL]CTKTM BCTC cap nhat lan 3 ban hanh';

const SUPPORTED_EXTENSIONS = new Set([
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.md',
  '.rtf',
  '.html',
  '.htm',
  '.json',
]);

app.use(cors());
app.use(express.json({ limit: '15mb' }));

const uploadDir = path.join(os.tmpdir(), 'doclens-uploads');
const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname);
    cb(null, `upload-${safeSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB max per file
});

async function scanDirectoryTree(dirPath: string): Promise<{
  node: FolderTreeNode | null;
  count: number;
}> {
  const dirName = path.basename(dirPath);
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const children: FolderTreeNode[] = [];
  let totalFiles = 0;

  // Sort directories first, then natural alphabetical order
  entries.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) {
      return a.isDirectory() ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'vi', { numeric: true });
  });

  for (const entry of entries) {
    // Skip Office temporary lock files (~$...) and .tmp files
    if (entry.name.startsWith('~') || entry.name.startsWith('.')) {
      continue;
    }

    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = await scanDirectoryTree(fullPath);
      if (sub.node && sub.count > 0) {
        children.push(sub.node);
        totalFiles += sub.count;
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(ext)) continue;

      const stat = await fs.stat(fullPath);
      children.push({
        name: entry.name,
        path: fullPath,
        isDirectory: false,
        extension: ext,
        size: stat.size,
      });
      totalFiles += 1;
    }
  }

  return {
    node: {
      name: dirName,
      path: dirPath,
      isDirectory: true,
      children,
      fileCount: totalFiles,
    },
    count: totalFiles,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    defaultCorpusDir: DEFAULT_CORPUS_DIR,
    supportedExtensions: Array.from(SUPPORTED_EXTENSIONS),
  });
});

app.get('/api/library/tree', async (req, res) => {
  if (process.env.VERCEL) {
    res.json({
      rootPath: '',
      totalFiles: 0,
      tree: null,
      cloudMode: true,
    });
    return;
  }

  const explicitDir =
    typeof req.query.dir === 'string' ? req.query.dir.trim() : '';
  const isDefaultLookup = !explicitDir || explicitDir === DEFAULT_CORPUS_DIR;
  const requestedRoot = explicitDir || DEFAULT_CORPUS_DIR;

  try {
    const resolvedRoot = path.resolve(requestedRoot);
    const stat = await fs.stat(resolvedRoot);
    if (!stat.isDirectory()) {
      res.status(400).json({ error: 'Đường dẫn không phải là thư mục hợp lệ.' });
      return;
    }

    const scanned = await scanDirectoryTree(resolvedRoot);
    res.json({
      rootPath: resolvedRoot,
      totalFiles: scanned.count,
      tree: scanned.node,
    });
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (isDefaultLookup && code === 'ENOENT') {
      res.json({
        rootPath: '',
        totalFiles: 0,
        tree: null,
      });
      return;
    }
    const message = err instanceof Error ? err.message : 'Không thể đọc thư mục.';
    res.status(404).json({
      error: `Không tìm thấy hoặc không thể truy cập thư mục: ${message}`,
    });
  }
});

app.post('/api/documents/open-local', async (req, res) => {
  try {
    const { filePath } = req.body as { filePath?: string };
    if (!filePath || typeof filePath !== 'string') {
      res.status(400).json({ error: 'Thiếu đường dẫn file cần mở.' });
      return;
    }

    const resolved = path.resolve(filePath);
    const ext = path.extname(resolved).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      res.status(400).json({
        error: `Định dạng ${ext || '(không rõ)'} chưa được hỗ trợ.`,
      });
      return;
    }

    const parsed = await parseDocumentFromPath(resolved);
    res.json({ document: parsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi không xác định khi giải mã tài liệu.';
    res.status(500).json({
      error: `Không thể đọc nội dung tài liệu: ${message}`,
    });
  }
});

app.post('/api/documents/upload', upload.array('files', 30), async (req, res) => {
  const uploadedFiles = (req.files as Express.Multer.File[]) ?? [];
  if (uploadedFiles.length === 0) {
    res.status(400).json({ error: 'Chưa có file nào được tải lên.' });
    return;
  }

  const results = [];
  const errors: Array<{ fileName: string; message: string }> = [];

  const forceVisionOcr =
    req.query.ocr === 'true' ||
    (req.body as { ocr?: string } | undefined)?.ocr === 'true';

  for (const file of uploadedFiles) {
    // Decode UTF-8 original filename safely (Multer latin1 quirk)
    let originalName = file.originalname;
    try {
      const decoded = Buffer.from(file.originalname, 'latin1').toString('utf8');
      if (!decoded.includes('\uFFFD')) {
        originalName = decoded;
      }
    } catch {
      // Keep as-is
    }

    try {
      const doc = await parseDocumentFromPath(file.path, originalName, {
        forceVisionOcr,
      });
      // Omit temp path on client response
      doc.filePath = undefined;
      results.push(doc);
    } catch (err) {
      errors.push({
        fileName: originalName,
        message: err instanceof Error ? err.message : 'Lỗi giải mã file',
      });
    } finally {
      await fs.unlink(file.path).catch(() => undefined);
    }
  }

  res.json({ documents: results, errors });
});

app.post('/api/documents/export-docx', async (req, res) => {
  try {
    const body = req.body as {
      document?: Pick<ParsedDocument, 'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'>;
      frameMarks?: BlockFrameMark[];
      inlineMarks?: InlineTextMark[];
    };

    if (!body?.document?.fileName || !Array.isArray(body.document.blocks)) {
      res.status(400).json({ error: 'Thiếu dữ liệu tài liệu để chuyển sang Word.' });
      return;
    }

    const buffer = await buildDocxBuffer(
      {
        id: body.document.id ?? 'doc-export',
        fileName: body.document.fileName,
        extension: body.document.extension,
        wordCount: body.document.wordCount,
        blocks: body.document.blocks,
      },
      Array.isArray(body.frameMarks) ? body.frameMarks : [],
      Array.isArray(body.inlineMarks) ? body.inlineMarks : []
    );

    const baseName = body.document.fileName.replace(/\.[^.]+$/, '') || 'tai-lieu';
    const safeAscii =
      baseName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'tai-lieu';
    const utf8FileName = encodeURIComponent(`${baseName}.docx`);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeAscii}.docx"; filename*=UTF-8''${utf8FileName}`
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Lỗi không xác định khi xuất file Word.';
    res.status(500).json({ error: `Không thể chuyển sang Word: ${message}` });
  }
});

app.post('/api/documents/export-docx-merged', async (req, res) => {
  try {
    const body = req.body as {
      documents?: Array<
        Pick<ParsedDocument, 'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'>
      >;
      frameMarks?: BlockFrameMark[];
      inlineMarks?: InlineTextMark[];
    };

    if (!Array.isArray(body?.documents) || body.documents.length === 0) {
      res.status(400).json({ error: 'Cần ít nhất một tài liệu để gộp sang Word.' });
      return;
    }

    const buffer = await buildMergedDocxBuffer(
      body.documents,
      Array.isArray(body.frameMarks) ? body.frameMarks : [],
      Array.isArray(body.inlineMarks) ? body.inlineMarks : []
    );

    const fileName = `Tong-hop-${body.documents.length}-tai-lieu.docx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Lỗi không xác định khi gộp file Word.';
    res.status(500).json({ error: `Không thể gộp sang Word: ${message}` });
  }
});

app.get('/api/ai/providers', (_req, res) => {
  res.json({ providers: listAIProviders() });
});

app.get('/api/ai/status', (_req, res) => {
  const providers = listAIProviders();
  res.json({
    configured: providers.some((p) => p.id !== 'ollama-local' && p.configured),
    providers,
  });
});

function parseAiRequestBody(raw: unknown): AIAnalyzeRequest | null {
  const body = raw as Partial<AIAnalyzeRequest>;
  if (
    !body?.action ||
    !body?.document?.fileName ||
    !Array.isArray(body?.document?.blocks)
  ) {
    return null;
  }

  const groundingMode: AIGroundingMode =
    body.groundingMode === 'with-web-sources'
      ? 'with-web-sources'
      : 'internal-only';

  return {
    provider: typeof body.provider === 'string' ? body.provider : 'gemini-3.8-flash',
    groundingMode,
    action: body.action,
    question: typeof body.question === 'string' ? body.question : undefined,
    selectedText:
      typeof body.selectedText === 'string' ? body.selectedText : undefined,
    history: Array.isArray(body.history) ? body.history : undefined,
    document: body.document,
    documents: Array.isArray(body.documents) ? body.documents : undefined,
  };
}

app.post('/api/ai/analyze', async (req, res) => {
  try {
    const parsed = parseAiRequestBody(req.body);
    if (!parsed) {
      res.status(400).json({ error: 'Thiếu thông tin tài liệu cần phân tích.' });
      return;
    }

    const result = await analyzeWithAI(parsed);
    res.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Lỗi không xác định khi gọi AI.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/ai/analyze-stream', async (req, res) => {
  const parsed = parseAiRequestBody(req.body);
  if (!parsed) {
    res.status(400).json({ error: 'Thiếu thông tin tài liệu cần phân tích.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let closed = false;
  req.on('close', () => {
    closed = true;
  });

  const sendEvent = (event: string, data: unknown) => {
    if (closed) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await analyzeWithAIStream(parsed, (chunk) => {
      sendEvent('delta', { text: chunk });
    });
    sendEvent('done', result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Lỗi không xác định khi gọi AI.';
    sendEvent('error', { error: message });
  } finally {
    if (!closed) res.end();
  }
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[DocLens Server] Running at http://localhost:${PORT}`);
  });
}

export default app;
