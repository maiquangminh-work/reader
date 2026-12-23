import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

const blockSchema = z
  .object({
    id: z.string().min(1).max(128),
    kind: z.string().min(1).max(64),
    text: z.string().max(100_000),
    rows: z.array(z.array(z.string().max(10_000)).max(200)).max(2_000).optional(),
  })
  .passthrough();

const frameMarkSchema = z
  .object({
    id: z.string().min(1).max(128),
    docId: z.string().min(1).max(128),
    blockId: z.string().min(1).max(128),
    color: z.enum(['yellow', 'green', 'blue', 'pink']),
    note: z.string().max(5_000).optional(),
    createdAt: z.string().max(64),
  })
  .passthrough();

const inlineMarkSchema = z
  .object({
    id: z.string().min(1).max(128),
    docId: z.string().min(1).max(128),
    blockId: z.string().min(1).max(128),
    text: z.string().max(2_000),
    style: z.enum(['highlight', 'bold', 'bold-highlight']),
    color: z.enum(['yellow', 'green', 'blue', 'pink']),
    createdAt: z.string().max(64),
  })
  .passthrough();

const exportDocumentPayloadSchema = z
  .object({
    id: z.string().max(128).optional(),
    fileName: z.string().min(1).max(255),
    extension: z.string().max(20),
    wordCount: z.number().nonnegative().max(5_000_000),
    blocks: z.array(blockSchema).max(10_000),
  })
  .passthrough();

export const openLocalSchema = z.object({
  filePath: z.string().min(1).max(1_024),
});

export const exportDocxSchema = z.object({
  document: exportDocumentPayloadSchema,
  frameMarks: z.array(frameMarkSchema).max(5_000).optional().default([]),
  inlineMarks: z.array(inlineMarkSchema).max(10_000).optional().default([]),
});

export const exportMergedDocxSchema = z.object({
  documents: z.array(exportDocumentPayloadSchema).min(1).max(30),
  frameMarks: z.array(frameMarkSchema).max(10_000).optional().default([]),
  inlineMarks: z.array(inlineMarkSchema).max(20_000).optional().default([]),
});

const aiDocSchema = z.object({
  fileName: z.string().min(1).max(255),
  blocks: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        kind: z.string().min(1).max(64),
        text: z.string().max(100_000),
        rows: z.array(z.array(z.string().max(10_000)).max(200)).max(1_000).optional(),
      })
    )
    .max(5_000),
});

export const aiAnalyzeSchema = z.object({
  provider: z.string().max(64).optional(),
  groundingMode: z.enum(['internal-only', 'with-web-sources']).optional(),
  action: z.enum(['summarize', 'auto-frame', 'explain-selection', 'ask']),
  question: z.string().max(8_000).optional(),
  selectedText: z.string().max(8_000).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(10_000),
      })
    )
    .max(40)
    .optional(),
  document: aiDocSchema,
  documents: z.array(aiDocSchema).max(30).optional(),
});

export const voiceChatSchema = z.object({
  message: z.string().min(1).max(4_000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4_000),
      })
    )
    .max(20)
    .optional(),
  modelConfig: z.object({
    name: z.string().min(1).max(120),
    systemPrompt: z.string().max(6_000),
    knowledge: z.string().max(20_000).optional(),
    examples: z
      .array(
        z.object({
          input: z.string().max(2_000),
          output: z.string().max(2_000),
        })
      )
      .max(50)
      .optional(),
    voiceSamples: z
      .array(
        z.object({
          transcript: z.string().max(1_000),
          label: z.string().max(120),
        })
      )
      .max(50)
      .optional(),
  }),
  allowActions: z.boolean().optional(),
  todayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Dữ liệu gửi lên không hợp lệ.',
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}
