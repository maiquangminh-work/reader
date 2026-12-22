import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type {
  BlockFrameMark,
  DocumentBlock,
  InlineTextMark,
  MarkColor,
  ParsedDocument,
} from '../../src/types/document.ts';

const FRAME_FILL_HEX: Record<MarkColor, { bg: string; border: string }> = {
  yellow: { bg: 'FFFBEB', border: 'E5A924' },
  green: { bg: 'F0FDF6', border: '22A861' },
  blue: { bg: 'F0F7FF', border: '3B82F6' },
  pink: { bg: 'FFF1F6', border: 'D14D79' },
};

const INLINE_FILL_HEX: Record<MarkColor, string> = {
  yellow: 'FEF08A',
  green: 'BBF7D0',
  blue: 'BFDBFE',
  pink: 'FBCFE8',
};

const DEFAULT_FONT = 'Calibri';
const INK_PRIMARY = '261820';
const INK_MUTED = '7A5A67';
const ROSE_ACCENT = 'C85A7C';
const ROSE_TINT = 'FAF0F3';
const BORDER_ROSE = 'E6CBD4';

function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isRepeatingTableHeaderRow(
  row: string[],
  rowIdx: number,
  allRows: string[][]
): boolean {
  if (rowIdx === 0) return true;
  const nonEmpty = row.map((c) => (c ?? '').trim()).filter(Boolean);
  if (nonEmpty.length < 3) return false;

  // Check if >= 60% of cells match numbered header tokens like "Câu 11", "Bài 2", "STT", "Mục 3"
  const numberedHeaderHits = nonEmpty.filter((c) =>
    /^(Câu|Bài|STT|Phần|Mục|Ý|Đề)\s*\d*\.?$/i.test(c)
  ).length;
  if (numberedHeaderHits / nonEmpty.length >= 0.6) {
    return true;
  }

  // Or match prefix pattern of row 0 (e.g. row 0 starts with "Câu " across cells)
  const firstRow = (allRows[0] ?? []).map((c) => (c ?? '').trim()).filter(Boolean);
  const firstPrefix = firstRow[0]?.match(/^([A-Za-zÀ-ỹĐđ]+)\s+\d+/)?.[1]?.toLowerCase();
  if (firstPrefix) {
    const prefixHits = nonEmpty.filter((c) =>
      c.toLowerCase().startsWith(`${firstPrefix} `)
    ).length;
    if (prefixHits / nonEmpty.length >= 0.6) {
      return true;
    }
  }

  return false;
}

function buildStyledTextRuns(
  text: string,
  blockInlines: InlineTextMark[],
  baseOpts: {
    font?: string;
    size?: number;
    bold?: boolean;
    italics?: boolean;
    color?: string;
  }
): TextRun[] {
  const font = baseOpts.font ?? DEFAULT_FONT;
  const size = baseOpts.size ?? 22;
  const color = baseOpts.color ?? INK_PRIMARY;

  const validMarks = blockInlines
    .filter((m) => m.text.trim().length > 0)
    .sort((a, b) => b.text.trim().length - a.text.trim().length);

  if (validMarks.length === 0 || !text) {
    return [
      new TextRun({
        text,
        font,
        size,
        bold: baseOpts.bold,
        italics: baseOpts.italics,
        color,
      }),
    ];
  }

  const pattern = validMarks.map((m) => escapeRegExp(m.text.trim())).join('|');
  const regex = new RegExp(`(${pattern})`, 'gi');
  const parts = text.split(regex);

  const runs: TextRun[] = [];
  for (const part of parts) {
    if (!part) continue;
    const lower = part.toLowerCase();
    const hit = validMarks.find((m) => m.text.trim().toLowerCase() === lower);
    if (!hit) {
      runs.push(
        new TextRun({
          text: part,
          font,
          size,
          bold: baseOpts.bold,
          italics: baseOpts.italics,
          color,
        })
      );
      continue;
    }

    const isBold =
      baseOpts.bold || hit.style === 'bold' || hit.style === 'bold-highlight';
    const hasHighlight =
      hit.style === 'highlight' || hit.style === 'bold-highlight';
    const fillHex = INLINE_FILL_HEX[hit.color] ?? INLINE_FILL_HEX.yellow;

    runs.push(
      new TextRun({
        text: part,
        font,
        size,
        bold: isBold,
        italics: baseOpts.italics,
        color,
        shading: hasHighlight
          ? { type: ShadingType.CLEAR, color: 'auto', fill: fillHex }
          : undefined,
      })
    );
  }

  return runs;
}

function buildTableElement(
  block: DocumentBlock,
  blockInlines: InlineTextMark[]
): Table {
  const rows = block.rows ?? [];
  const colCount = Math.max(1, ...rows.map((r) => r.length));
  const maxCellLen = rows.reduce(
    (max, row) => Math.max(max, ...row.map((c) => (c ?? '').trim().length)),
    0
  );
  const isCompactGrid = colCount >= 4 && maxCellLen <= 16;

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
  };

  const colWidthPct = Math.floor(100 / colCount);

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((row, rIdx) => {
      const padded = Array.from({ length: colCount }, (_, cIdx) => row[cIdx] ?? '');
      const isHeader = isRepeatingTableHeaderRow(padded, rIdx, rows);
      return new TableRow({
        tableHeader: rIdx === 0,
        children: padded.map(
          (cellText) =>
            new TableCell({
              width: { size: colWidthPct, type: WidthType.PERCENTAGE },
              borders: cellBorders,
              shading: isHeader
                ? { type: ShadingType.CLEAR, color: 'auto', fill: ROSE_TINT }
                : undefined,
              margins: {
                top: 100,
                bottom: 100,
                left: 110,
                right: 110,
              },
              children: [
                new Paragraph({
                  alignment: isCompactGrid ? AlignmentType.CENTER : AlignmentType.LEFT,
                  spacing: { before: 0, after: 0, line: 276 },
                  children: buildStyledTextRuns(cellText, blockInlines, {
                    size: isCompactGrid ? 20 : 21,
                    bold: isHeader || (isCompactGrid && !isHeader),
                    color: isCompactGrid && !isHeader ? ROSE_ACCENT : INK_PRIMARY,
                  }),
                }),
              ],
            })
        ),
      });
    }),
  });
}

function buildDocumentChildren(
  doc: Pick<ParsedDocument, 'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'>,
  frameMarks: BlockFrameMark[],
  inlineMarks: InlineTextMark[]
): Array<Paragraph | Table> {
  const frameByBlock = new Map<string, BlockFrameMark>();
  for (const fm of frameMarks) {
    if (fm.blockId && (!fm.docId || fm.docId === doc.id) && !frameByBlock.has(fm.blockId)) {
      frameByBlock.set(fm.blockId, fm);
    }
  }

  const inlinesByBlock = new Map<string, InlineTextMark[]>();
  for (const im of inlineMarks) {
    if (im.blockId && (!im.docId || im.docId === doc.id)) {
      const list = inlinesByBlock.get(im.blockId) ?? [];
      list.push(im);
      inlinesByBlock.set(im.blockId, list);
    }
  }

  const displayTitle = stripExtension(doc.fileName);
  const metaParts: string[] = [];
  if (doc.extension) {
    metaParts.push(`Nguồn: ${doc.extension.replace('.', '').toUpperCase()}`);
  }
  if (typeof doc.wordCount === 'number' && doc.wordCount > 0) {
    metaParts.push(`${doc.wordCount.toLocaleString('vi-VN')} từ`);
  }
  metaParts.push('Chuẩn hóa sang Word (.docx) bởi DocLens');

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 0, after: 80 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: ROSE_ACCENT, space: 6 },
      },
      children: [
        new TextRun({
          text: displayTitle,
          font: DEFAULT_FONT,
          size: 36,
          bold: true,
          color: INK_PRIMARY,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 40, after: 280 },
      children: [
        new TextRun({
          text: metaParts.join('  •  '),
          font: DEFAULT_FONT,
          size: 18,
          italics: true,
          color: INK_MUTED,
        }),
      ],
    }),
  ];

  for (const blk of doc.blocks) {
    const frame = frameByBlock.get(blk.id);
    const frameStyle = frame ? FRAME_FILL_HEX[frame.color] ?? FRAME_FILL_HEX.yellow : undefined;
    const blockInlines = inlinesByBlock.get(blk.id) ?? [];

    if (blk.kind === 'page-break') {
      children.push(
        new Paragraph({
          children: [new PageBreak()],
        })
      );
      continue;
    }

    if (blk.kind === 'sheet-header') {
      children.push(
        new Paragraph({
          spacing: { before: 320, after: 120 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: ROSE_TINT },
          border: {
            left: { style: BorderStyle.SINGLE, size: 18, color: ROSE_ACCENT, space: 8 },
          },
          children: [
            new TextRun({
              text: blk.text,
              font: DEFAULT_FONT,
              size: 26,
              bold: true,
              color: INK_PRIMARY,
            }),
          ],
        })
      );
      continue;
    }

    if (blk.kind === 'heading') {
      const level = blk.level ?? 2;
      const headingLevel =
        level === 1
          ? HeadingLevel.HEADING_1
          : level === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      const fontSize = level === 1 ? 28 : level === 2 ? 25 : 23;
      children.push(
        new Paragraph({
          heading: headingLevel,
          spacing: { before: level === 1 ? 280 : 200, after: 100 },
          children: buildStyledTextRuns(blk.text, blockInlines, {
            size: fontSize,
            bold: true,
            color: level === 1 ? ROSE_ACCENT : INK_PRIMARY,
          }),
        })
      );
      continue;
    }

    if (blk.kind === 'table' && blk.rows && blk.rows.length > 0) {
      children.push(buildTableElement(blk, blockInlines));
      children.push(
        new Paragraph({
          spacing: { before: 0, after: 140 },
          children: [],
        })
      );
      if (frame?.note) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 120 },
            indent: { left: 240 },
            children: [
              new TextRun({
                text: `Ghi chú: ${frame.note}`,
                font: DEFAULT_FONT,
                size: 19,
                italics: true,
                color: INK_MUTED,
              }),
            ],
          })
        );
      }
      continue;
    }

    if (blk.kind === 'code') {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120, line: 276 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F7F2F4' },
          border: {
            top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 4 },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 4 },
            left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 6 },
            right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 6 },
          },
          children: [
            new TextRun({
              text: blk.text,
              font: 'Consolas',
              size: 19,
              color: INK_PRIMARY,
            }),
          ],
        })
      );
      continue;
    }

    if (blk.kind === 'list-item') {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 40, after: 60, line: 312 },
          shading: frameStyle
            ? { type: ShadingType.CLEAR, color: 'auto', fill: frameStyle.bg }
            : undefined,
          children: buildStyledTextRuns(blk.text, blockInlines, {
            size: 22,
            color: INK_PRIMARY,
          }),
        })
      );
      if (frame?.note) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 80 },
            indent: { left: 420 },
            children: [
              new TextRun({
                text: `Ghi chú: ${frame.note}`,
                font: DEFAULT_FONT,
                size: 19,
                italics: true,
                color: INK_MUTED,
              }),
            ],
          })
        );
      }
      continue;
    }

    children.push(
      new Paragraph({
        spacing: { before: 60, after: 110, line: 320 },
        shading: frameStyle
          ? { type: ShadingType.CLEAR, color: 'auto', fill: frameStyle.bg }
          : undefined,
        border: frameStyle
          ? {
              left: {
                style: BorderStyle.SINGLE,
                size: 16,
                color: frameStyle.border,
                space: 8,
              },
            }
          : undefined,
        children: buildStyledTextRuns(blk.text, blockInlines, {
          size: 22,
          color: INK_PRIMARY,
        }),
      })
    );

    if (frame?.note) {
      children.push(
        new Paragraph({
          spacing: { before: 0, after: 100 },
          indent: { left: 240 },
          children: [
            new TextRun({
              text: `Ghi chú: ${frame.note}`,
              font: DEFAULT_FONT,
              size: 19,
              italics: true,
              color: INK_MUTED,
            }),
          ],
        })
      );
    }
  }

  return children;
}

function wrapA4WordDocument(children: Array<Paragraph | Table>): Document {
  return new Document({
    styles: {
      default: {
        document: {
          run: {
            font: DEFAULT_FONT,
            size: 22,
            color: INK_PRIMARY,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 1200, bottom: 1200, left: 1300, right: 1300 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'Trang ',
                    font: DEFAULT_FONT,
                    size: 18,
                    color: INK_MUTED,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: DEFAULT_FONT,
                    size: 18,
                    color: INK_MUTED,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

export async function buildDocxBuffer(
  doc: Pick<ParsedDocument, 'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'>,
  frameMarks: BlockFrameMark[] = [],
  inlineMarks: InlineTextMark[] = []
): Promise<Buffer> {
  const children = buildDocumentChildren(doc, frameMarks, inlineMarks);
  return Packer.toBuffer(wrapA4WordDocument(children));
}

export async function buildMergedDocxBuffer(
  docs: Array<Pick<ParsedDocument, 'id' | 'fileName' | 'extension' | 'wordCount' | 'blocks'>>,
  frameMarks: BlockFrameMark[] = [],
  inlineMarks: InlineTextMark[] = []
): Promise<Buffer> {
  const allChildren: Array<Paragraph | Table> = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 0, after: 100 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 14, color: ROSE_ACCENT, space: 6 },
      },
      children: [
        new TextRun({
          text: `TỔNG HỢP ${docs.length} TÀI LIỆU`,
          font: DEFAULT_FONT,
          size: 38,
          bold: true,
          color: INK_PRIMARY,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 40, after: 200 },
      children: [
        new TextRun({
          text: 'Hợp nhất & chuẩn hóa sang Word (.docx) bởi DocLens',
          font: DEFAULT_FONT,
          size: 19,
          italics: true,
          color: INK_MUTED,
        }),
      ],
    }),
    ...docs.map(
      (d, idx) =>
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 30, after: 50 },
          children: [
            new TextRun({
              text: `${idx + 1}. ${d.fileName}`,
              font: DEFAULT_FONT,
              size: 22,
              bold: true,
              color: INK_PRIMARY,
            }),
            new TextRun({
              text: `  (${d.wordCount.toLocaleString('vi-VN')} từ)`,
              font: DEFAULT_FONT,
              size: 19,
              color: INK_MUTED,
            }),
          ],
        })
    ),
    new Paragraph({ children: [new PageBreak()] }),
  ];

  docs.forEach((doc, idx) => {
    if (idx > 0) {
      allChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
    allChildren.push(...buildDocumentChildren(doc, frameMarks, inlineMarks));
  });

  return Packer.toBuffer(wrapA4WordDocument(allChildren));
}
