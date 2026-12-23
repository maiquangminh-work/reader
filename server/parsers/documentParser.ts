import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import JSZip from 'jszip';
import type { DocumentBlock, ParsedDocument } from '../../src/types/document.ts';
import { analyzeAndEnrichBlocks, detectHeadingLevel } from '../analyzer/insightEngine.ts';
import { extractWithGeminiVision, isGeminiVisionAvailable } from '../ai/visionOcr.ts';

const execFileAsync = promisify(execFile);

type RawBlock = Omit<DocumentBlock, 'autoImportanceScore'>;

function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();
}

function parseHtmlToBlocks(html: string): RawBlock[] {
  const blocks: RawBlock[] = [];
  let idx = 0;

  // Match headings, tables, list items, and paragraphs sequentially
  const tokenRegex = /<(h[1-6]|table|li|p|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null = null;

  while ((match = tokenRegex.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === 'table') {
      const rows: string[][] = [];
      const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let rowMatch: RegExpExecArray | null = null;
      while ((rowMatch = rowRegex.exec(inner)) !== null) {
        const cells: string[] = [];
        const cellRegex = /<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi;
        let cellMatch: RegExpExecArray | null = null;
        while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
          cells.push(stripHtmlTags(cellMatch[2]).replace(/\s+/g, ' ').trim());
        }
        if (cells.some((c) => c.length > 0)) {
          rows.push(cells);
        }
      }
      if (rows.length > 0) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: 'table',
          text: rows[0].filter(Boolean).join(' — '),
          rows,
        });
      }
      continue;
    }

    const text = stripHtmlTags(inner).replace(/[ \t]+/g, ' ').trim();
    if (!text) continue;

    if (tag.startsWith('h')) {
      const level = Math.min(4, Math.max(1, Number.parseInt(tag.slice(1), 10) || 2));
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'heading',
        level,
        text,
      });
    } else if (tag === 'li') {
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'list-item',
        text,
      });
    } else if (tag === 'pre') {
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'code',
        text,
      });
    } else {
      const inferredHeading = detectHeadingLevel(text);
      if (inferredHeading) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: 'heading',
          level: inferredHeading,
          text,
        });
      } else {
        blocks.push({
          id: `blk-${++idx}`,
          kind: 'paragraph',
          text,
        });
      }
    }
  }

  // If HTML didn't match standard block tags, fallback to plain text lines
  if (blocks.length === 0) {
    return parsePlainTextToBlocks(stripHtmlTags(html));
  }

  return blocks;
}

function parseMarkdownPipeRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  // Require at least 2 pipes or leading+trailing pipe so normal prose with one "|" isn't treated as a table
  const pipeCount = (trimmed.match(/\|/g) ?? []).length;
  if (pipeCount < 2) return null;
  let inner = trimmed;
  if (inner.startsWith('|')) inner = inner.slice(1);
  if (inner.endsWith('|')) inner = inner.slice(0, -1);
  const cells = inner.split('|').map((c) => c.trim());
  return cells.length >= 2 ? cells : null;
}

function isMarkdownTableSeparator(cells: string[]): boolean {
  return cells.every((c) => /^:?-{2,}:?$/.test(c.trim()) || c.trim() === '');
}

export function parsePlainTextToBlocks(rawText: string): RawBlock[] {
  const blocks: RawBlock[] = [];
  let idx = 0;

  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  let tableAccumulator: string[][] = [];

  const flushTable = () => {
    if (tableAccumulator.length >= 2) {
      const maxCols = Math.max(...tableAccumulator.map((r) => r.length));
      if (maxCols >= 2) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: 'table',
          text: tableAccumulator[0].filter(Boolean).join(' — '),
          rows: tableAccumulator,
        });
        tableAccumulator = [];
        return;
      }
    }
    // If only 1 tab-separated line, emit as paragraph
    for (const row of tableAccumulator) {
      const joined = row.filter(Boolean).join('   ');
      if (joined) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: 'paragraph',
          text: joined,
        });
      }
    }
    tableAccumulator = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const cleanedLine = rawLine.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();
    if (!cleanedLine) {
      if (tableAccumulator.length > 0) {
        // Tolerate a single blank line between consecutive tab-separated or pipe-separated table rows
        const nextLine = lines[i + 1];
        if (nextLine && nextLine.includes('\t')) {
          const nextCells = nextLine
            .split('\t')
            .map((c) => c.replace(/[\x00-\x1F]/g, ' ').trim());
          if (nextCells.filter(Boolean).length >= 2) {
            continue;
          }
        }
        if (nextLine && parseMarkdownPipeRow(nextLine)) {
          continue;
        }
        flushTable();
      }
      continue;
    }

    // Explicit page break marker from PDF parser or standalone "Trang N"
    const pageBreakMarker = cleanedLine.match(/^\[\[PAGE_BREAK:(\d+)\]\]$/);
    if (pageBreakMarker) {
      if (tableAccumulator.length > 0) flushTable();
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'page-break',
        text: `Trang ${pageBreakMarker[1]}`,
      });
      continue;
    }
    const standalonePageLabel = cleanedLine.match(/^Trang\s+(\d+)$/i);
    if (standalonePageLabel) {
      if (tableAccumulator.length > 0) flushTable();
      // Skip redundant "Trang 1" header at very top of document
      if (blocks.length === 0 && standalonePageLabel[1] === '1') {
        continue;
      }
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'page-break',
        text: `Trang ${standalonePageLabel[1]}`,
      });
      continue;
    }

    // Markdown pipe-separated table rows (e.g. from .md or Gemini Vision OCR)
    const pipeCells = parseMarkdownPipeRow(cleanedLine);
    if (pipeCells) {
      if (isMarkdownTableSeparator(pipeCells)) {
        continue;
      }
      if (pipeCells.filter(Boolean).length >= 2) {
        tableAccumulator.push(pipeCells);
        continue;
      }
    }

    // Tab-separated rows (common in WordExtractor .doc and coordinate-aware PDF tables)
    if (rawLine.includes('\t')) {
      const cells = rawLine
        .split('\t')
        .map((c) => c.replace(/[\x00-\x1F]/g, ' ').trim());
      if (cells.filter(Boolean).length >= 2) {
        tableAccumulator.push(cells);
        continue;
      }
    }

    if (tableAccumulator.length > 0) {
      flushTable();
    }

    // Markdown headings
    const mdHeading = cleanedLine.match(/^(#{1,4})\s+(.+)$/);
    if (mdHeading) {
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'heading',
        level: mdHeading[1].length,
        text: mdHeading[2].trim(),
      });
      continue;
    }

    // Bullet points
    const bulletMatch = cleanedLine.match(/^([-•*+]|\([a-z0-9]+\)|[a-z]\))\s+(.+)$/i);
    if (bulletMatch) {
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'list-item',
        text: bulletMatch[2].trim(),
      });
      continue;
    }

    const headingLevel = detectHeadingLevel(cleanedLine);
    if (headingLevel) {
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'heading',
        level: headingLevel,
        text: cleanedLine,
      });
    } else {
      blocks.push({
        id: `blk-${++idx}`,
        kind: 'paragraph',
        text: cleanedLine,
      });
    }
  }

  if (tableAccumulator.length > 0) {
    flushTable();
  }

  return blocks;
}

async function parseDocxBuffer(buffer: Buffer): Promise<RawBlock[]> {
  const result = await mammoth.convertToHtml({ buffer });
  if (result.value && result.value.trim()) {
    return parseHtmlToBlocks(result.value);
  }
  const rawResult = await mammoth.extractRawText({ buffer });
  return parsePlainTextToBlocks(rawResult.value || '');
}

async function parseLegacyDocFile(filePath: string): Promise<RawBlock[]> {
  const extractor = new WordExtractor();
  const extracted = await extractor.extract(filePath);
  const parts = [
    extracted.getHeaders({ includeFooters: false }),
    extracted.getBody(),
    extracted.getFootnotes(),
    extracted.getEndnotes(),
  ]
    .filter((s) => typeof s === 'string' && s.trim().length > 0)
    .join('\n\n');

  return parsePlainTextToBlocks(parts);
}

function parseCsvToMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_m, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10))
    );
}

function colRefToIndex(cellRef: string): number {
  const letters = cellRef.match(/^[A-Za-z]+/)?.[0]?.toUpperCase() ?? '';
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, index - 1);
}

function extractXmlTextNodes(xmlFragment: string): string {
  const parts: string[] = [];
  const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let m: RegExpExecArray | null = null;
  while ((m = tRegex.exec(xmlFragment)) !== null) {
    parts.push(decodeXmlEntities(m[1]));
  }
  return parts.join('').replace(/\s+/g, ' ').trim();
}

function getXmlAttr(attrs: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = attrs.match(new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*"([^"]*)"`));
  return match ? decodeXmlEntities(match[1]) : undefined;
}

function parseSharedStringsXml(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null = null;
  while ((m = siRegex.exec(xml)) !== null) {
    strings.push(extractXmlTextNodes(m[1]));
  }
  return strings;
}

function parseWorkbookSheetsXml(
  workbookXml: string,
  relsXml: string
): Array<{ name: string; path: string }> {
  const targetByRelId = new Map<string, string>();
  const relRegex = /<Relationship\b([^>]*?)\/?>/g;
  let rm: RegExpExecArray | null = null;
  while ((rm = relRegex.exec(relsXml)) !== null) {
    const id = getXmlAttr(rm[1], 'Id');
    const target = getXmlAttr(rm[1], 'Target');
    if (id && target) {
      const cleaned = target.replace(/^\/+/, '');
      const normalized = cleaned.startsWith('xl/') ? cleaned : `xl/${cleaned}`;
      targetByRelId.set(id, normalized);
    }
  }

  const sheets: Array<{ name: string; path: string }> = [];
  const sheetRegex = /<sheet\b([^>]*?)\/?>/g;
  let sm: RegExpExecArray | null = null;
  let fallbackIdx = 1;
  while ((sm = sheetRegex.exec(workbookXml)) !== null) {
    const name = getXmlAttr(sm[1], 'name') ?? `Sheet ${fallbackIdx}`;
    const relId = getXmlAttr(sm[1], 'r:id');
    const resolvedPath =
      (relId ? targetByRelId.get(relId) : undefined) ??
      `xl/worksheets/sheet${fallbackIdx}.xml`;
    sheets.push({ name, path: resolvedPath });
    fallbackIdx += 1;
  }
  return sheets;
}

function parseWorksheetXml(xml: string, sharedStrings: string[]): string[][] {
  const matrix: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null = null;

  while ((rm = rowRegex.exec(xml)) !== null) {
    const rowBody = rm[1];
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null = null;
    let seqCol = 0;

    while ((cm = cellRegex.exec(rowBody)) !== null) {
      const attrs = cm[1] ?? '';
      const body = cm[2] ?? '';
      const ref = getXmlAttr(attrs, 'r');
      const colIdx = ref ? colRefToIndex(ref) : seqCol;
      seqCol = colIdx + 1;

      const cellType = getXmlAttr(attrs, 't') ?? '';
      let value = '';

      if (cellType === 'inlineStr') {
        const isMatch = body.match(/<is(?:\s[^>]*)?>([\s\S]*?)<\/is>/);
        value = isMatch ? extractXmlTextNodes(isMatch[1]) : '';
      } else {
        const vMatch = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
        const rawVal = vMatch ? decodeXmlEntities(vMatch[1]).trim() : '';
        if (cellType === 's') {
          const sIdx = Number.parseInt(rawVal, 10);
          value = Number.isFinite(sIdx) ? sharedStrings[sIdx] ?? '' : '';
        } else if (cellType === 'b') {
          value = rawVal === '1' ? 'TRUE' : rawVal === '0' ? 'FALSE' : '';
        } else if (!cellType || cellType === 'n') {
          const num = Number(rawVal);
          if (rawVal !== '' && Number.isFinite(num)) {
            value = Number.isInteger(num)
              ? num.toLocaleString('vi-VN')
              : num.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
          } else {
            value = rawVal;
          }
        } else {
          value = rawVal.replace(/\s+/g, ' ').trim();
        }
      }

      while (cells.length < colIdx) {
        cells.push('');
      }
      cells[colIdx] = value;
    }

    if (cells.some((c) => c.length > 0)) {
      matrix.push(cells);
    }
  }

  return matrix;
}

function appendSheetMatrixBlocks(
  blocks: RawBlock[],
  sheetName: string,
  matrix: string[][],
  nextId: () => string
): void {
  if (matrix.length === 0) return;

  blocks.push({
    id: nextId(),
    kind: 'sheet-header',
    level: 1,
    sheetName,
    text: `Bảng tính: ${sheetName}`,
  });

  let tableRows: string[][] = [];

  const flushSheetTable = () => {
    if (tableRows.length === 0) return;
    let maxColIndex = 0;
    for (const r of tableRows) {
      for (let c = r.length - 1; c >= 0; c--) {
        if (r[c] !== '') {
          if (c > maxColIndex) maxColIndex = c;
          break;
        }
      }
    }
    const trimmedRows = tableRows.map((r) => r.slice(0, Math.min(maxColIndex + 1, 16)));
    blocks.push({
      id: nextId(),
      kind: 'table',
      sheetName,
      text: trimmedRows[0].filter(Boolean).join(' — '),
      rows: trimmedRows,
    });
    tableRows = [];
  };

  for (const cells of matrix) {
    const nonEmpty = cells.filter((c) => c.length > 0);
    if (nonEmpty.length === 0) {
      flushSheetTable();
      continue;
    }

    if (nonEmpty.length === 1 && nonEmpty[0].length > 25 && tableRows.length === 0) {
      const lineText = nonEmpty[0];
      const headingLvl = detectHeadingLevel(lineText);
      blocks.push({
        id: nextId(),
        kind: headingLvl ? 'heading' : 'paragraph',
        level: headingLvl,
        sheetName,
        text: lineText,
      });
    } else {
      tableRows.push(cells);
    }
  }

  flushSheetTable();
}

async function parseSpreadsheetBuffer(
  buffer: Buffer,
  ext: string
): Promise<{ blocks: RawBlock[]; sheetNames: string[] }> {
  if (ext === '.xls') {
    throw new Error(
      'Định dạng .xls cũ đã tạm ngưng hỗ trợ vì lý do bảo mật. Vui lòng mở trong Excel/Google Sheets và lưu lại thành .xlsx.'
    );
  }

  const blocks: RawBlock[] = [];
  let idx = 0;
  const nextId = () => `blk-${++idx}`;

  if (ext === '.csv') {
    const matrix = parseCsvToMatrix(buffer.toString('utf-8'));
    appendSheetMatrixBlocks(blocks, 'CSV', matrix, nextId);
    return { blocks, sheetNames: matrix.length > 0 ? ['CSV'] : [] };
  }

  // Parse .xlsx entirely in memory via JSZip (no filesystem extraction => zero Zip Slip risk)
  const zip = await JSZip.loadAsync(buffer);
  const sharedStringsXml =
    (await zip.file('xl/sharedStrings.xml')?.async('string')) ?? '';
  const sharedStrings = sharedStringsXml
    ? parseSharedStringsXml(sharedStringsXml)
    : [];

  const workbookXml =
    (await zip.file('xl/workbook.xml')?.async('string')) ?? '';
  const relsXml =
    (await zip.file('xl/_rels/workbook.xml.rels')?.async('string')) ?? '';
  const sheetRefs = parseWorkbookSheetsXml(workbookXml, relsXml);

  const sheetNames: string[] = [];
  for (const sheetRef of sheetRefs) {
    const sheetXml = await zip.file(sheetRef.path)?.async('string');
    if (!sheetXml) continue;
    const matrix = parseWorksheetXml(sheetXml, sharedStrings);
    if (matrix.length > 0) {
      sheetNames.push(sheetRef.name);
      appendSheetMatrixBlocks(blocks, sheetRef.name, matrix, nextId);
    }
  }

  return { blocks, sheetNames };
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
}

interface PdfPageData {
  getTextContent: (opts?: {
    normalizeWhitespace?: boolean;
    disableCombineTextItems?: boolean;
  }) => Promise<{ items: PdfTextItem[] }>;
}

function renderPdfPageWithLayout(pageData: PdfPageData, pageNum: number): Promise<string> {
  return pageData
    .getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false })
    .then((textContent) => {
      const positioned = (textContent.items ?? [])
        .filter((it) => typeof it.str === 'string' && it.str.length > 0 && Array.isArray(it.transform))
        .map((it) => {
          const x = Number(it.transform[4]) || 0;
          const y = Number(it.transform[5]) || 0;
          const fontSize =
            Math.abs(Number(it.transform[3])) ||
            Math.abs(Number(it.transform[0])) ||
            Math.abs(Number(it.height)) ||
            10;
          const width =
            typeof it.width === 'number' && it.width > 0
              ? it.width
              : it.str.length * fontSize * 0.48;
          return { str: it.str, x, y, width, fontSize };
        })
        .filter((it) => it.str.trim().length > 0);

      if (positioned.length === 0) return '';

      // Sort top-to-bottom by Y descending
      positioned.sort((a, b) => b.y - a.y || a.x - b.x);

      const visualLines: Array<{
        y: number;
        fontSize: number;
        items: typeof positioned;
      }> = [];

      for (const item of positioned) {
        const current = visualLines.find(
          (line) =>
            Math.abs(item.y - line.y) <=
            Math.max(2.5, Math.max(line.fontSize, item.fontSize) * 0.38)
        );
        if (current) {
          current.items.push(item);
        } else {
          visualLines.push({
            y: item.y,
            fontSize: item.fontSize,
            items: [item],
          });
        }
      }

      visualLines.sort((a, b) => b.y - a.y);

      const renderedLines: string[] = [];
      if (pageNum > 1) {
        renderedLines.push(`[[PAGE_BREAK:${pageNum}]]`);
      }

      for (const line of visualLines) {
        line.items.sort((a, b) => a.x - b.x);
        let text = '';
        for (let i = 0; i < line.items.length; i++) {
          const curr = line.items[i];
          if (i === 0) {
            text = curr.str.trimStart();
            continue;
          }
          const prev = line.items[i - 1];
          const gap = curr.x - (prev.x + prev.width);
          const avgFont = (prev.fontSize + curr.fontSize) / 2;

          if (gap > Math.max(8, avgFont * 0.85)) {
            text = `${text.trimEnd()}\t${curr.str.trimStart()}`;
          } else if (gap > Math.max(1.5, avgFont * 0.16)) {
            if (!text.endsWith(' ') && !curr.str.startsWith(' ')) {
              text += ' ';
            }
            text += curr.str;
          } else {
            text += curr.str;
          }
        }
        const finalLine = text.replace(/^[ ]+|[ ]+$/g, '');
        if (finalLine) {
          renderedLines.push(finalLine);
        }
      }

      return renderedLines.join('\n');
    });
}

async function parsePdfFile(filePath: string, buffer: Buffer): Promise<RawBlock[]> {
  // Prefer PyMuPDF via Python if installed (gives crisp Unicode Vietnamese extraction)
  try {
    const pyScript = [
      'import sys, json',
      'try:\n import pymupdf as fitz\nexcept ImportError:\n import fitz',
      'doc = fitz.open(sys.argv[1])',
      'pages = [page.get_text("text") for page in doc]',
      'sys.stdout.buffer.write(json.dumps({"text": "\\n\\n".join(pages)}, ensure_ascii=False).encode("utf-8"))',
    ].join('; ');

    const { stdout } = await execFileAsync('python', ['-c', pyScript, filePath], {
      maxBuffer: 25 * 1024 * 1024,
    });
    const parsed = JSON.parse(stdout) as { text: string };
    if (parsed.text && parsed.text.trim()) {
      return parsePlainTextToBlocks(parsed.text);
    }
  } catch {
    // Fallback to coordinate-aware pdf-parse in Node
  }

  const pdfParseModule = await import('pdf-parse');
  const pdfParse = pdfParseModule.default as (
    dataBuffer: Buffer,
    options?: { pagerender?: (pageData: PdfPageData) => Promise<string> }
  ) => Promise<{ text: string }>;

  let pageCounter = 0;
  const data = await pdfParse(buffer, {
    pagerender: (pageData) => {
      pageCounter += 1;
      return renderPdfPageWithLayout(pageData, pageCounter);
    },
  });
  return parsePlainTextToBlocks(data.text || '');
}

function parseRtfText(rawRtf: string): RawBlock[] {
  const stripped = rawRtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\tab/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/\\[a-z]+-?\d*\s?/gi, '')
    .replace(/[{}]/g, '');
  return parsePlainTextToBlocks(stripped);
}

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export async function parseDocumentFromPath(
  filePath: string,
  originalName?: string,
  options?: { forceVisionOcr?: boolean }
): Promise<ParsedDocument> {
  const stat = await fs.stat(filePath);
  const fileName = originalName ?? path.basename(filePath);
  // Handle double extensions like ".xls.xls" gracefully
  const lowerName = fileName.toLowerCase();
  let ext = path.extname(lowerName);
  if (!ext && lowerName.includes('.')) {
    ext = `.${lowerName.split('.').pop()}`;
  }

  const buffer = await fs.readFile(filePath);
  let rawBlocks: RawBlock[] = [];
  let sheetNames: string[] | undefined;
  let ocrUsed = false;

  if (ext in IMAGE_MIME_BY_EXT) {
    const markdown = await extractWithGeminiVision(
      buffer,
      IMAGE_MIME_BY_EXT[ext],
      fileName
    );
    rawBlocks = parsePlainTextToBlocks(markdown);
    ocrUsed = true;
  } else if (ext === '.docx') {
    rawBlocks = await parseDocxBuffer(buffer);
  } else if (ext === '.doc') {
    // Check magic bytes: some .doc files are actually OOXML zip or RTF disguised as .doc
    const magicHex = buffer.subarray(0, 4).toString('hex');
    const magicAscii = buffer.subarray(0, 5).toString('ascii');
    if (magicHex === '504b0304') {
      rawBlocks = await parseDocxBuffer(buffer);
    } else if (magicAscii === '{\\rtf') {
      rawBlocks = parseRtfText(buffer.toString('latin1'));
    } else {
      rawBlocks = await parseLegacyDocFile(filePath);
    }
  } else if (ext === '.xls' || ext === '.xlsx' || ext === '.csv') {
    const res = await parseSpreadsheetBuffer(buffer, ext);
    rawBlocks = res.blocks;
    sheetNames = res.sheetNames;
  } else if (ext === '.pdf') {
    if (options?.forceVisionOcr) {
      const markdown = await extractWithGeminiVision(
        buffer,
        'application/pdf',
        fileName
      );
      rawBlocks = parsePlainTextToBlocks(markdown);
      ocrUsed = true;
    } else {
      rawBlocks = await parsePdfFile(filePath, buffer);
      // Auto-detect scanned PDF (nearly empty extracted text) and fallback to Gemini Vision OCR if key is present
      const extractedWords = rawBlocks.reduce(
        (sum, b) => sum + (b.text ? b.text.trim().split(/\s+/).filter(Boolean).length : 0),
        0
      );
      if (
        extractedWords < 25 &&
        buffer.length <= 18 * 1024 * 1024 &&
        isGeminiVisionAvailable()
      ) {
        try {
          const markdown = await extractWithGeminiVision(
            buffer,
            'application/pdf',
            fileName
          );
          const ocrBlocks = parsePlainTextToBlocks(markdown);
          if (ocrBlocks.length > 0) {
            rawBlocks = ocrBlocks;
            ocrUsed = true;
          }
        } catch {
          // Keep standard extraction if Vision OCR fails
        }
      }
    }
  } else if (ext === '.html' || ext === '.htm') {
    rawBlocks = parseHtmlToBlocks(buffer.toString('utf-8'));
  } else if (ext === '.rtf') {
    rawBlocks = parseRtfText(buffer.toString('utf-8'));
  } else if (ext === '.json') {
    try {
      const pretty = JSON.stringify(JSON.parse(buffer.toString('utf-8')), null, 2);
      rawBlocks = [{ id: 'blk-1', kind: 'code', text: pretty }];
    } catch {
      rawBlocks = parsePlainTextToBlocks(buffer.toString('utf-8'));
    }
  } else {
    // .txt, .md, and any other text format
    rawBlocks = parsePlainTextToBlocks(buffer.toString('utf-8'));
  }

  const enriched = analyzeAndEnrichBlocks(rawBlocks);
  const estimatedReadMinutes = Math.max(1, Math.ceil(enriched.wordCount / 210));
  const idHash = crypto
    .createHash('sha1')
    .update(`${fileName}:${stat.size}:${filePath}`)
    .digest('hex')
    .slice(0, 12);

  return {
    id: `doc-${idHash}`,
    fileName,
    filePath,
    extension: ext || '.txt',
    fileSize: stat.size,
    importedAt: new Date().toISOString(),
    wordCount: enriched.wordCount,
    estimatedReadMinutes,
    ocrUsed: ocrUsed || undefined,
    sheetNames,
    blocks: enriched.blocks,
    outline: enriched.outline,
    autoTakeaways: enriched.autoTakeaways,
    glossaryHits: enriched.glossaryHits,
    summaryStats: enriched.summaryStats,
  };
}
