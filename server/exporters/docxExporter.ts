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
  MarkColor,
  ParsedDocument,
} from '../../src/types/document.ts';

const FRAME_FILL_HEX: Record<MarkColor, { bg: string; border: string }> = {
  yellow: { bg: 'FFFBEB', border: 'E5A924' },
  green: { bg: 'F0FDF6', border: '22A861' },
  blue: { bg: 'F0F7FF', border: '3B82F6' },
  pink: { bg: 'FFF1F6', border: 'D14D79' },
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

function buildTableElement(block: DocumentBlock): Table {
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
      const isHeader = rIdx === 0;
      return new TableRow({
        tableHeader: isHeader,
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
                left: 120,
                right: 120,
              },
              children: [
                new Paragraph({
                  alignment: isCompactGrid ? AlignmentType.CENTER : AlignmentType.LEFT,
                  spacing: { before: 0, after: 0, line: 276 },
                  children: [
                    new TextRun({
                      text: cellText,
                      font: DEFAULT_FONT,
                      size: isCompactGrid ? 20 : 21,
                      bold: isHeader,
                      color: INK_PRIMARY,
                    }),
                  ],
                }),
              ],
            })
        ),
      });
    }),
  });
}

export async function buildDocxBuffer(
  doc: Pick<ParsedDocument, 'fileName' | 'extension' | 'wordCount' | 'blocks'>,
  frameMarks: BlockFrameMark[] = []
): Promise<Buffer> {
  const frameByBlock = new Map<string, BlockFrameMark>();
  for (const fm of frameMarks) {
    if (fm.blockId && !frameByBlock.has(fm.blockId)) {
      frameByBlock.set(fm.blockId, fm);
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
          children: [
            new TextRun({
              text: blk.text,
              font: DEFAULT_FONT,
              size: fontSize,
              bold: true,
              color: level === 1 ? ROSE_ACCENT : INK_PRIMARY,
            }),
          ],
        })
      );
      continue;
    }

    if (blk.kind === 'table' && blk.rows && blk.rows.length > 0) {
      children.push(buildTableElement(blk));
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
          children: [
            new TextRun({
              text: blk.text,
              font: DEFAULT_FONT,
              size: 22,
              color: INK_PRIMARY,
            }),
          ],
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

    // Standard paragraph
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
        children: [
          new TextRun({
            text: blk.text,
            font: DEFAULT_FONT,
            size: 22,
            color: INK_PRIMARY,
          }),
        ],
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

  const wordDoc = new Document({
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

  return Packer.toBuffer(wordDoc);
}
