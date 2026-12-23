import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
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
import {
  runPersonalModelChat,
  transcribeAudioBuffer,
  type VoiceChatRequest,
} from './ai/voiceService.ts';
import { isProductionCloud, requireAllowedUser } from './middleware/auth.ts';
import { aiLimiter, apiLimiter, uploadLimiter } from './middleware/rateLimit.ts';
import { validateUploadedFileMagicBytes } from './middleware/uploadSecurity.ts';
import {
  aiAnalyzeSchema,
  exportDocxSchema,
  exportMergedDocxSchema,
  openLocalSchema,
  validateBody,
  voiceChatSchema,
} from './middleware/validate.ts';

reloadLocalEnv();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

// Never hardcode personal filesystem paths; opt-in via LOCAL_CORPUS_DIR in local dev only
export function getLocalCorpusDir(): string {
  if (isProductionCloud()) return '';
  return (process.env.LOCAL_CORPUS_DIR ?? '').trim();
}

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
  '.json',
]);

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
  })
);

function getAllowedOrigins(): Set<string> {
  const configured = (process.env.ALLOWED_ORIGINS ?? '').trim();
  const origins = configured
    ? configured
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : [];

  if (!isProductionCloud()) {
    origins.push('http://localhost:5173', 'http://127.0.0.1:5173');
  }
  return new Set(origins);
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / non-browser requests with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed = getAllowedOrigins();
      const normalized = origin.replace(/\/+$/, '');
      if (allowed.has(normalized)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })
);

const smallJson = express.json({ limit: '2mb' });
const largeJson = express.json({ limit: '10mb' });
app.use(smallJson);

const uploadDir = path.join(os.tmpdir(), 'doclens-uploads');
const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `upload-${safeSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
});

const audioUpload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

const ALLOWED_AUDIO_EXTS = new Set([
  '.webm',
  '.mp4',
  '.m4a',
  '.mp3',
  '.wav',
  '.ogg',
  '.aac',
]);

function isPathWithinDirectory(targetPath: string, rootDir: string): boolean {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

async function scanDirectoryTree(dirPath: string): Promise<{
  node: FolderTreeNode | null;
  count: number;
}> {
  const dirName = path.basename(dirPath);
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const children: FolderTreeNode[] = [];
  let totalFiles = 0;

  entries.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) {
      return a.isDirectory() ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'vi', { numeric: true });
  });

  for (const entry of entries) {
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

// Minimal public healthcheck — never expose local filesystem paths or internal config
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Require rate limiting + authenticated allowlisted user on all functional APIs
app.use('/api/library', apiLimiter, requireAllowedUser);
app.use('/api/documents', apiLimiter, requireAllowedUser);
app.use('/api/ai', apiLimiter, requireAllowedUser);
app.use('/api/voice', apiLimiter, requireAllowedUser);

app.get('/api/library/tree', async (req, res) => {
  const allowedRoot = getLocalCorpusDir();
  if (isProductionCloud() || !allowedRoot) {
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
  const requestedRoot = explicitDir || allowedRoot;

  try {
    const resolvedAllowed = path.resolve(allowedRoot);
    const resolvedRequested = path.resolve(requestedRoot);

    if (
      resolvedRequested !== resolvedAllowed &&
      !isPathWithinDirectory(resolvedRequested, resolvedAllowed)
    ) {
      res.status(403).json({
        error: 'Chỉ được phép duyệt thư mục nằm trong phạm vi LOCAL_CORPUS_DIR đã cấu hình.',
      });
      return;
    }

    const stat = await fs.stat(resolvedRequested);
    if (!stat.isDirectory()) {
      res.status(400).json({ error: 'Đường dẫn không phải là thư mục hợp lệ.' });
      return;
    }

    const scanned = await scanDirectoryTree(resolvedRequested);
    res.json({
      rootPath: resolvedRequested,
      totalFiles: scanned.count,
      tree: scanned.node,
    });
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      res.json({
        rootPath: '',
        totalFiles: 0,
        tree: null,
      });
      return;
    }
    res.status(404).json({
      error: 'Không tìm thấy hoặc không thể truy cập thư mục.',
    });
  }
});

app.post(
  '/api/documents/open-local',
  validateBody(openLocalSchema),
  async (req, res) => {
    const allowedRoot = getLocalCorpusDir();
    if (isProductionCloud() || !allowedRoot) {
      res.status(403).json({
        error: 'Tính năng đọc file cục bộ bị tắt trên môi trường cloud.',
      });
      return;
    }

    try {
      const { filePath } = req.body as { filePath: string };
      const resolved = path.resolve(filePath);
      if (!isPathWithinDirectory(resolved, allowedRoot)) {
        res.status(403).json({
          error: 'Đường dẫn file nằm ngoài thư mục LOCAL_CORPUS_DIR được phép.',
        });
        return;
      }

      const ext = path.extname(resolved).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: `Định dạng ${ext || '(không rõ)'} chưa được hỗ trợ.`,
        });
        return;
      }

      const parsed = await parseDocumentFromPath(resolved);
      res.json({ document: parsed });
    } catch {
      res.status(500).json({
        error: 'Không thể đọc nội dung tài liệu cục bộ.',
      });
    }
  }
);

app.post(
  '/api/documents/upload',
  uploadLimiter,
  upload.array('files', 30),
  async (req, res) => {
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
      let originalName = path.basename(file.originalname);
      try {
        const decoded = Buffer.from(originalName, 'latin1').toString('utf8');
        if (!decoded.includes('\uFFFD')) {
          originalName = path.basename(decoded);
        }
      } catch {
        // Keep sanitized basename
      }

      const ext = path.extname(originalName).toLowerCase();

      try {
        if (!SUPPORTED_EXTENSIONS.has(ext)) {
          throw new Error(`Định dạng ${ext || '(không rõ)'} chưa được hỗ trợ.`);
        }
        await validateUploadedFileMagicBytes(file.path, ext);
        const doc = await parseDocumentFromPath(file.path, originalName, {
          forceVisionOcr,
        });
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
  }
);

app.post(
  '/api/documents/export-docx',
  largeJson,
  validateBody(exportDocxSchema),
  async (req, res) => {
    try {
      const body = req.body as {
        document: Pick<
          ParsedDocument,
          'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'
        >;
        frameMarks: BlockFrameMark[];
        inlineMarks: InlineTextMark[];
      };

      const buffer = await buildDocxBuffer(
        {
          id: body.document.id ?? 'doc-export',
          fileName: body.document.fileName,
          extension: body.document.extension,
          wordCount: body.document.wordCount,
          blocks: body.document.blocks,
        },
        body.frameMarks,
        body.inlineMarks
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
    } catch {
      res.status(500).json({ error: 'Không thể chuyển sang file Word.' });
    }
  }
);

app.post(
  '/api/documents/export-docx-merged',
  largeJson,
  validateBody(exportMergedDocxSchema),
  async (req, res) => {
    try {
      const body = req.body as {
        documents: Array<
          Pick<
            ParsedDocument,
            'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'
          >
        >;
        frameMarks: BlockFrameMark[];
        inlineMarks: InlineTextMark[];
      };

      const buffer = await buildMergedDocxBuffer(
        body.documents,
        body.frameMarks,
        body.inlineMarks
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
    } catch {
      res.status(500).json({ error: 'Không thể gộp các tài liệu sang Word.' });
    }
  }
);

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

function toAiRequest(raw: Record<string, unknown>): AIAnalyzeRequest {
  const groundingMode: AIGroundingMode =
    raw.groundingMode === 'with-web-sources'
      ? 'with-web-sources'
      : 'internal-only';

  return {
    provider:
      typeof raw.provider === 'string' ? raw.provider : 'gemini-3.8-flash',
    groundingMode,
    action: raw.action as AIAnalyzeRequest['action'],
    question: typeof raw.question === 'string' ? raw.question : undefined,
    selectedText:
      typeof raw.selectedText === 'string' ? raw.selectedText : undefined,
    history: Array.isArray(raw.history)
      ? (raw.history as AIAnalyzeRequest['history'])
      : undefined,
    document: raw.document as AIAnalyzeRequest['document'],
    documents: Array.isArray(raw.documents)
      ? (raw.documents as AIAnalyzeRequest['documents'])
      : undefined,
  };
}

app.post(
  '/api/ai/analyze',
  aiLimiter,
  largeJson,
  validateBody(aiAnalyzeSchema),
  async (req, res) => {
    try {
      const result = await analyzeWithAI(
        toAiRequest(req.body as Record<string, unknown>)
      );
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Lỗi không xác định khi gọi AI.';
      res.status(400).json({ error: message });
    }
  }
);

app.post(
  '/api/ai/analyze-stream',
  aiLimiter,
  largeJson,
  validateBody(aiAnalyzeSchema),
  async (req, res) => {
    const parsed = toAiRequest(req.body as Record<string, unknown>);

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
  }
);

app.post(
  '/api/voice/transcribe',
  aiLimiter,
  audioUpload.single('audio'),
  async (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Chưa nhận được tệp âm thanh.' });
      return;
    }

    const originalName = path.basename(file.originalname || 'voice.webm');
    const ext = path.extname(originalName).toLowerCase() || '.webm';

    try {
      if (!ALLOWED_AUDIO_EXTS.has(ext)) {
        res.status(400).json({
          error: `Định dạng âm thanh ${ext} chưa được hỗ trợ.`,
        });
        return;
      }
      const buffer = await fs.readFile(file.path);
      const result = await transcribeAudioBuffer(
        buffer,
        file.mimetype || 'audio/webm',
        originalName
      );
      res.json(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể xử lý tệp âm thanh.';
      res.status(400).json({ error: msg });
    } finally {
      await fs.unlink(file.path).catch(() => undefined);
    }
  }
);

app.post(
  '/api/voice/chat',
  aiLimiter,
  validateBody(voiceChatSchema),
  async (req, res) => {
    try {
      const result = await runPersonalModelChat(req.body as VoiceChatRequest);
      res.json(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể phản hồi từ model AI.';
      res.status(400).json({ error: msg });
    }
  }
);

if (!process.env.VERCEL) {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[Home API Server] Running locally at http://127.0.0.1:${PORT}`);
  });
}

export default app;
