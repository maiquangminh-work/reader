import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Columns2,
  Eye,
  FileDown,
  Files,
  FileText,
  Layers,
  MousePointer,
  PanelLeftOpen,
  ScanText,
  Search,
  Sparkles,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { MARK_COLORS, MARK_COLOR_LIST } from '../constants/highlightCategories.ts';
import type { VisibilityMode } from '../shared/config/appConfig.ts';
import {
  exportDocumentToWord,
  exportMergedDocumentsToWord,
} from '../services/documentApi.ts';
import type {
  BlockFrameMark,
  DocumentBlock,
  InlineMarkStyle,
  InlineTextMark,
  MarkColor,
  ParsedDocument,
} from '../types/document.ts';
import { useReaderStore, type ActiveToolMode, type RawPreviewInfo } from '../store/useReaderStore.ts';

interface SelectionMiniBar {
  blockId: string;
  selectedText: string;
  x: number;
  y: number;
}

interface ReadingCanvasProps {
  isLeftSidebarOpen: boolean;
  onOpenLeftSidebar: () => void;
  isSavedDrawerOpen: boolean;
  onToggleSavedDrawer: () => void;
  isAiDrawerOpen: boolean;
  onToggleAiDrawer: () => void;
  onAskAiAboutSelection: (text: string) => void;
  onCreateTaskFromSelection?: (text: string, visibility?: VisibilityMode) => void;

  openDocs: ParsedDocument[];
  activeDoc: ParsedDocument | null;
  isParsingDoc: boolean;
  parseError: string | null;

  searchQuery: string;
  onSearchChange: (q: string) => void;
  showOnlyMarked: boolean;
  onToggleShowOnlyMarked: () => void;
  showAutoHints: boolean;
  onToggleShowAutoHints: () => void;
  fontSizeStep: number;
  onAdjustFontSize: (delta: number) => void;
  activeBlockId: string | null;
  activeSheetFilter: string | 'all';
  onSheetFilterChange: (sheet: string | 'all') => void;

  toolMode: ActiveToolMode;
  onToolModeChange: (mode: ActiveToolMode) => void;
  activeColor: MarkColor;
  onActiveColorChange: (color: MarkColor) => void;

  frameMarks: BlockFrameMark[];
  inlineMarks: InlineTextMark[];
  onToggleFrameMark: (docId: string, blockId: string, color?: MarkColor) => void;
  onAddInlineMark: (payload: {
    docId: string;
    blockId: string;
    text: string;
    style: InlineMarkStyle;
    color: MarkColor;
  }) => void;
  onRemoveInlineMark: (id: string) => void;

  onSelectOpenDoc: (docId: string) => void;
  onCloseOpenDoc: (docId: string) => void;
  onUploadFiles: (files: File[]) => void;
  onQuickOpenSample: () => void;
  hasLibraryFiles: boolean;

  rawPreview: RawPreviewInfo | null;
  isSplitViewOpen: boolean;
  onToggleSplitView: () => void;
  isReOcrRunning: boolean;
  onReOcrWithVision: () => void;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

function isRepeatingHeaderRow(
  row: string[],
  rowIdx: number,
  allRows: string[][]
): boolean {
  if (rowIdx === 0) return true;
  const nonEmpty = row.map((c) => (c ?? '').trim()).filter(Boolean);
  if (nonEmpty.length < 3) return false;

  const numberedHits = nonEmpty.filter((c) =>
    /^(Câu|Bài|STT|Phần|Mục|Ý|Đề)\s*\d*\.?$/i.test(c)
  ).length;
  if (numberedHits / nonEmpty.length >= 0.6) return true;

  const firstRow = (allRows[0] ?? []).map((c) => (c ?? '').trim()).filter(Boolean);
  const firstPrefix = firstRow[0]?.match(/^([A-Za-zÀ-ỹĐđ]+)\s+\d+/)?.[1]?.toLowerCase();
  if (firstPrefix) {
    const prefixHits = nonEmpty.filter((c) =>
      c.toLowerCase().startsWith(`${firstPrefix} `)
    ).length;
    if (prefixHits / nonEmpty.length >= 0.6) return true;
  }

  return false;
}

function renderFormattedText(
  text: string,
  searchQuery: string,
  blockInlineMarks: InlineTextMark[],
  onRemoveInlineMark: (id: string) => void
) {
  if (!text) return null;

  const tokens: Array<{
    phrase: string;
    kind: 'search' | 'inline';
    mark?: InlineTextMark;
  }> = [];

  if (searchQuery.trim().length >= 2) {
    tokens.push({ phrase: searchQuery.trim(), kind: 'search' });
  }

  for (const m of blockInlineMarks) {
    if (m.text.trim().length >= 1) {
      tokens.push({ phrase: m.text.trim(), kind: 'inline', mark: m });
    }
  }

  if (tokens.length === 0) return text;

  tokens.sort((a, b) => b.phrase.length - a.phrase.length);
  const pattern = tokens.map((t) => escapeRegExp(t.phrase)).join('|');
  if (!pattern) return text;

  const regex = new RegExp(`(${pattern})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const lower = part.toLowerCase();
    const hit = tokens.find((t) => t.phrase.toLowerCase() === lower);
    if (!hit) return <span key={idx}>{part}</span>;

    if (hit.kind === 'search') {
      return (
        <mark key={idx} className="search-hit">
          {part}
        </mark>
      );
    }

    const mark = hit.mark!;
    const c = MARK_COLORS[mark.color];

    if (mark.style === 'bold') {
      return (
        <strong
          key={idx}
          className="user-bold-word"
          title="Nhấp để bỏ bôi đậm"
          onClick={(e) => {
            e.stopPropagation();
            onRemoveInlineMark(mark.id);
          }}
        >
          {part}
        </strong>
      );
    }

    if (mark.style === 'bold-highlight') {
      return (
        <mark
          key={idx}
          className="user-color-word is-bold"
          style={{ backgroundColor: c.inlineBg, color: c.inlineText }}
          title="Nhấp để bỏ đánh dấu từ này"
          onClick={(e) => {
            e.stopPropagation();
            onRemoveInlineMark(mark.id);
          }}
        >
          {part}
        </mark>
      );
    }

    return (
      <mark
        key={idx}
        className="user-color-word"
        style={{ backgroundColor: c.inlineBg, color: c.inlineText }}
        title="Nhấp để bỏ tô màu từ này"
        onClick={(e) => {
          e.stopPropagation();
          onRemoveInlineMark(mark.id);
        }}
      >
        {part}
      </mark>
    );
  });
}

export function ReadingCanvas({
  isLeftSidebarOpen,
  onOpenLeftSidebar,
  isSavedDrawerOpen,
  onToggleSavedDrawer,
  isAiDrawerOpen,
  onToggleAiDrawer,
  onAskAiAboutSelection,
  onCreateTaskFromSelection,
  openDocs,
  activeDoc,
  isParsingDoc,
  parseError,
  searchQuery,
  onSearchChange,
  showOnlyMarked,
  onToggleShowOnlyMarked,
  showAutoHints,
  onToggleShowAutoHints,
  fontSizeStep,
  onAdjustFontSize,
  activeBlockId,
  activeSheetFilter,
  onSheetFilterChange,
  toolMode,
  onToolModeChange,
  activeColor,
  onActiveColorChange,
  frameMarks,
  inlineMarks,
  onToggleFrameMark,
  onAddInlineMark,
  onRemoveInlineMark,
  onSelectOpenDoc,
  onCloseOpenDoc,
  onUploadFiles,
  onQuickOpenSample,
  hasLibraryFiles,
  rawPreview,
  isSplitViewOpen,
  onToggleSplitView,
  isReOcrRunning,
  onReOcrWithVision,
}: ReadingCanvasProps) {
  const [miniBar, setMiniBar] = useState<SelectionMiniBar | null>(null);
  const [isSpeakingSelection, setIsSpeakingSelection] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [isExportingMerged, setIsExportingMerged] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const readProgressByDoc = useReaderStore((s) => s.readProgressByDoc);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activeDocIdRef = useRef<string | null>(activeDoc?.id ?? null);
  const lastSavedPctRef = useRef<number>(-1);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeakSelection = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeakingSelection) {
      window.speechSynthesis.cancel();
      setIsSpeakingSelection(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'vi-VN';
    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) utter.voice = viVoice;
    utter.rate = 1.02;
    utter.onend = () => setIsSpeakingSelection(false);
    utter.onerror = () => setIsSpeakingSelection(false);
    setIsSpeakingSelection(true);
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    activeDocIdRef.current = activeDoc?.id ?? null;
    lastSavedPctRef.current = activeDoc?.id
      ? (useReaderStore.getState().readProgressByDoc[activeDoc.id] ?? -1)
      : -1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingSelection(false);
  }, [activeDoc?.id]);

  useEffect(() => {
    if (!activeBlockId) return;
    const el = document.getElementById(`doc-block-${activeBlockId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeBlockId]);

  useEffect(() => {
    setExportError(null);
  }, [activeDoc?.id]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    let rafId = 0;

    const onScroll = () => {
      setMiniBar(null);
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const docId = activeDocIdRef.current;
        if (!docId) return;
        const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight);
        const pct = Math.min(100, Math.max(0, Math.round((vp.scrollTop / maxScroll) * 100)));
        if (lastSavedPctRef.current < 0 || Math.abs(pct - lastSavedPctRef.current) >= 2) {
          lastSavedPctRef.current = pct;
          useReaderStore.getState().setReadProgress(docId, pct);
        }
      });
    };

    vp.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      vp.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const docFrames = activeDoc ? frameMarks.filter((f) => f.docId === activeDoc.id) : [];
  const docInlines = activeDoc ? inlineMarks.filter((m) => m.docId === activeDoc.id) : [];
  const totalDocMarks = docFrames.length + docInlines.length;

  const handleExportWord = async () => {
    if (!activeDoc || isExportingWord) return;
    setIsExportingWord(true);
    setExportError(null);
    try {
      await exportDocumentToWord(activeDoc, frameMarks, inlineMarks);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Không thể chuyển sang file Word.'
      );
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportMergedWord = async () => {
    if (openDocs.length < 2 || isExportingMerged) return;
    setIsExportingMerged(true);
    setExportError(null);
    try {
      await exportMergedDocumentsToWord(openDocs, frameMarks, inlineMarks);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Không thể gộp các tài liệu sang Word.'
      );
    } finally {
      setIsExportingMerged(false);
    }
  };

  const handleMouseUpOnDocument = () => {
    if (!activeDoc || toolMode === 'frame-painter') return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setMiniBar(null);
      return;
    }

    const text = sel.toString().trim();
    if (text.length < 1 || text.length > 600) {
      setMiniBar(null);
      return;
    }

    let node: Node | null = sel.anchorNode;
    let blockId: string | null = null;
    while (node && node !== document.body) {
      if (node instanceof HTMLElement && node.dataset.blockId) {
        blockId = node.dataset.blockId;
        break;
      }
      node = node.parentNode;
    }

    if (!blockId) {
      setMiniBar(null);
      return;
    }

    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setMiniBar({
      blockId,
      selectedText: text,
      x: Math.max(160, Math.min(window.innerWidth - 160, rect.left + rect.width / 2)),
      y: Math.max(76, rect.top - 10),
    });
  };

  const applySelectionFormat = (style: InlineMarkStyle, color?: MarkColor) => {
    if (!miniBar || !activeDoc) return;
    onAddInlineMark({
      docId: activeDoc.id,
      blockId: miniBar.blockId,
      text: miniBar.selectedText,
      style,
      color: color ?? activeColor,
    });
    window.getSelection()?.removeAllRanges();
    setMiniBar(null);
  };

  const applyFrameFromSelection = () => {
    if (!miniBar || !activeDoc) return;
    onToggleFrameMark(activeDoc.id, miniBar.blockId, activeColor);
    window.getSelection()?.removeAllRanges();
    setMiniBar(null);
  };

  const visibleBlocks: DocumentBlock[] = activeDoc
    ? activeDoc.blocks.filter((blk) => {
        if (blk.kind === 'page-break') {
          return !showOnlyMarked && searchQuery.trim().length < 2;
        }

        if (activeSheetFilter !== 'all' && blk.sheetName && blk.sheetName !== activeSheetFilter) {
          return false;
        }

        const hasFrame = docFrames.some((f) => f.blockId === blk.id);
        const hasInline = docInlines.some((m) => m.blockId === blk.id);
        const hasAuto = showAutoHints && blk.autoCategory !== undefined;

        if (showOnlyMarked) {
          if (blk.kind === 'heading' || blk.kind === 'sheet-header') return true;
          if (!hasFrame && !hasInline && !hasAuto) return false;
        }

        if (searchQuery.trim().length >= 2) {
          const q = searchQuery.trim().toLowerCase();
          const rowStr = blk.rows ? blk.rows.map((r) => r.join(' ')).join(' ').toLowerCase() : '';
          return blk.text.toLowerCase().includes(q) || rowStr.includes(q);
        }

        return true;
      })
    : [];

  const fontSizePx = 16.5 + fontSizeStep * 1.5;
  const showSplit = Boolean(activeDoc && rawPreview && isSplitViewOpen);
  const currentReadPct = activeDoc ? (readProgressByDoc[activeDoc.id] ?? 0) : 0;

  const minimapTicks =
    activeDoc && visibleBlocks.length > 0
      ? (() => {
          const denom = Math.max(1, visibleBlocks.length - 1);
          const indexById = new Map<string, number>();
          visibleBlocks.forEach((blk, idx) => indexById.set(blk.id, idx));
          const ticks: Array<{
            id: string;
            blockId: string;
            ratio: number;
            color: string;
            label: string;
          }> = [];
          for (const frame of docFrames) {
            const idx = indexById.get(frame.blockId);
            if (idx === undefined) continue;
            ticks.push({
              id: `mf-${frame.id}`,
              blockId: frame.blockId,
              ratio: idx / denom,
              color: MARK_COLORS[frame.color].swatch,
              label: frame.note || 'Khung đánh dấu',
            });
          }
          for (const mark of docInlines) {
            const idx = indexById.get(mark.blockId);
            if (idx === undefined) continue;
            ticks.push({
              id: `mi-${mark.id}`,
              blockId: mark.blockId,
              ratio: idx / denom,
              color: MARK_COLORS[mark.color].swatch,
              label: mark.text.slice(0, 60),
            });
          }
          return ticks;
        })()
      : [];

  const paperElement = activeDoc ? (
    <article
      className={`clean-paper ${toolMode === 'frame-painter' ? 'is-frame-cursor' : ''}`}
      style={{ fontSize: `${fontSizePx}px` }}
    >
      <header className="clean-doc-header">
        <div className="clean-doc-header-top">
          <div className="doc-badges-row">
            <span className="doc-source-pill">
              Chuẩn hóa Word · Nguồn {activeDoc.extension.replace('.', '').toUpperCase()}
            </span>
            {activeDoc.ocrUsed && (
              <span className="ocr-badge">
                <ScanText size={11} /> AI Vision OCR
              </span>
            )}
          </div>
          <div className="doc-paper-actions">
            {rawPreview && (
              <button
                type="button"
                className="reocr-btn"
                onClick={onReOcrWithVision}
                disabled={isReOcrRunning}
                title="Dùng Gemini Vision đọc lại bảng biểu, ảnh scan & công thức toán/hóa"
              >
                {isReOcrRunning ? (
                  <span className="btn-spinner is-rose" />
                ) : (
                  <ScanText size={13} />
                )}
                <span>{isReOcrRunning ? 'Đang OCR...' : 'Đọc lại AI Vision'}</span>
              </button>
            )}
            <button
              type="button"
              className="paper-export-link"
              onClick={() => void handleExportWord()}
              disabled={isExportingWord}
            >
              <FileDown size={13} />
              <span>{isExportingWord ? 'Đang chuyển...' : 'Tải bản Word (.docx)'}</span>
            </button>
          </div>
        </div>
        <h1 title={activeDoc.fileName}>{stripExtension(activeDoc.fileName)}</h1>
        <div className="clean-doc-meta">
          <span>{activeDoc.fileName}</span>
          <span>•</span>
          <span>{activeDoc.wordCount.toLocaleString('vi-VN')} từ</span>
          <span>•</span>
          <span>~{activeDoc.estimatedReadMinutes} phút đọc</span>
        </div>
      </header>

      <div className="clean-doc-body">
        {visibleBlocks.length === 0 ? (
          <p className="empty-filter-text">
            Không có nội dung khớp với bộ lọc hiện tại.
          </p>
        ) : (
          visibleBlocks.map((blk) => {
            if (blk.kind === 'page-break') {
              return (
                <div key={blk.id} className="clean-page-divider" aria-label={blk.text}>
                  <span>{blk.text}</span>
                </div>
              );
            }

            const frame = docFrames.find((f) => f.blockId === blk.id);
            const frameColor = frame ? MARK_COLORS[frame.color] : null;
            const blockInlines = docInlines.filter((m) => m.blockId === blk.id);
            const isFocused = activeBlockId === blk.id;
            const hasSubtleAutoHint = showAutoHints && blk.autoCategory !== undefined && !frame;

            if (blk.kind === 'sheet-header') {
              return (
                <div
                  key={blk.id}
                  id={`doc-block-${blk.id}`}
                  className="clean-sheet-heading"
                >
                  {blk.text}
                </div>
              );
            }

            if (blk.kind === 'heading') {
              const Tag = blk.level === 1 ? 'h2' : blk.level === 2 ? 'h3' : 'h4';
              return (
                <Tag
                  key={blk.id}
                  id={`doc-block-${blk.id}`}
                  data-block-id={blk.id}
                  className={`clean-heading lvl-${blk.level ?? 2} ${isFocused ? 'is-target' : ''}`}
                >
                  {renderFormattedText(
                    blk.text,
                    searchQuery,
                    blockInlines,
                    onRemoveInlineMark
                  )}
                </Tag>
              );
            }

            const frameStyle = frameColor
              ? {
                  backgroundColor: frameColor.frameBg,
                  borderColor: frameColor.frameBorder,
                }
              : undefined;

            if (blk.kind === 'table' && blk.rows) {
              const rows = blk.rows;
              const colCount = Math.max(1, ...rows.map((r) => r.length));
              const maxCellLen = rows.reduce(
                (max, row) => Math.max(max, ...row.map((c) => (c ?? '').trim().length)),
                0
              );
              const isCompactGrid = colCount >= 4 && maxCellLen <= 16;

              return (
                <div
                  key={blk.id}
                  id={`doc-block-${blk.id}`}
                  data-block-id={blk.id}
                  className={`clean-block clean-table-block ${frame ? 'is-framed' : ''} ${
                    hasSubtleAutoHint ? 'has-auto-hint' : ''
                  } ${isFocused ? 'is-target' : ''}`}
                  style={frameStyle}
                  onClick={() => {
                    if (toolMode === 'frame-painter') {
                      onToggleFrameMark(activeDoc.id, blk.id);
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`gutter-frame-btn ${frame ? 'is-active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFrameMark(activeDoc.id, blk.id);
                    }}
                    title={frame ? 'Bỏ đóng khung bảng này' : 'Đóng khung highlight bảng này'}
                  >
                    <Square size={13} />
                  </button>

                  <div className="clean-table-scroll">
                    <table className={`clean-table ${isCompactGrid ? 'is-compact-grid' : ''}`}>
                      <tbody>
                        {rows.map((row, rIdx) => {
                          const padded = Array.from(
                            { length: colCount },
                            (_, cIdx) => row[cIdx] ?? ''
                          );
                          const isHeader = isRepeatingHeaderRow(padded, rIdx, rows);
                          return (
                            <tr key={rIdx} className={isHeader ? 'is-header-row' : ''}>
                              {padded.map((cell, cIdx) => (
                                <td key={cIdx}>
                                  {renderFormattedText(
                                    cell,
                                    searchQuery,
                                    blockInlines,
                                    onRemoveInlineMark
                                  )}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            }

            if (blk.kind === 'code') {
              return (
                <pre
                  key={blk.id}
                  id={`doc-block-${blk.id}`}
                  data-block-id={blk.id}
                  className="clean-code"
                >
                  {blk.text}
                </pre>
              );
            }

            return (
              <div
                key={blk.id}
                id={`doc-block-${blk.id}`}
                data-block-id={blk.id}
                className={`clean-block ${frame ? 'is-framed' : ''} ${
                  hasSubtleAutoHint ? 'has-auto-hint' : ''
                } ${isFocused ? 'is-target' : ''}`}
                style={frameStyle}
                onClick={() => {
                  if (toolMode === 'frame-painter') {
                    onToggleFrameMark(activeDoc.id, blk.id);
                  }
                }}
              >
                <button
                  type="button"
                  className={`gutter-frame-btn ${frame ? 'is-active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFrameMark(activeDoc.id, blk.id);
                  }}
                  title={frame ? 'Bỏ khung đoạn này' : 'Đóng khung đoạn này'}
                >
                  <Square size={13} />
                </button>

                <p className="clean-paragraph">
                  {blk.kind === 'list-item' && <span className="clean-bullet">•</span>}
                  {renderFormattedText(
                    blk.text,
                    searchQuery,
                    blockInlines,
                    onRemoveInlineMark
                  )}
                </p>
              </div>
            );
          })
        )}
      </div>
    </article>
  ) : null;

  return (
    <main
      className={`clean-reader-main ${isDragOver ? 'is-drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) onUploadFiles(files);
      }}
    >
      {/* Row 1: Primary Document Tabs & Key Actions */}
      <header className="minimal-topbar">
        <div className="topbar-left">
          {!isLeftSidebarOpen && (
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenLeftSidebar}
              title="Mở danh sách tài liệu"
            >
              <PanelLeftOpen size={18} />
            </button>
          )}

          {openDocs.length > 0 ? (
            <div className="clean-tabs">
              {openDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={`clean-tab ${activeDoc?.id === doc.id ? 'is-active' : ''}`}
                  onClick={() => onSelectOpenDoc(doc.id)}
                  title={doc.fileName}
                >
                  <FileText size={13} className="clean-tab-icon" />
                  <span className="clean-tab-name">{doc.fileName}</span>
                  <button
                    type="button"
                    className="clean-tab-close"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseOpenDoc(doc.id);
                    }}
                    title="Đóng tab"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <span className="topbar-placeholder">
              Chọn tài liệu bên trái hoặc kéo thả file vào đây
            </span>
          )}
        </div>

        <div className="topbar-right">
          {activeDoc && (
            <>
              <button
                type="button"
                className="export-word-btn"
                onClick={() => void handleExportWord()}
                disabled={isExportingWord}
                title="Chuyển tài liệu hiện tại sang file Word (.docx) giữ nguyên highlight & ghi chú"
              >
                {isExportingWord ? (
                  <span className="btn-spinner" />
                ) : (
                  <FileDown size={14} />
                )}
                <span>{isExportingWord ? 'Đang xuất...' : 'Tải Word (.docx)'}</span>
              </button>

              {openDocs.length > 1 && (
                <button
                  type="button"
                  className="merge-word-btn"
                  onClick={() => void handleExportMergedWord()}
                  disabled={isExportingMerged}
                  title={`Gộp tất cả ${openDocs.length} tài liệu đang mở thành một file Word (.docx)`}
                >
                  {isExportingMerged ? (
                    <span className="btn-spinner is-rose" />
                  ) : (
                    <Files size={13} />
                  )}
                  <span>
                    {isExportingMerged
                      ? 'Đang gộp...'
                      : `Gộp ${openDocs.length} file → Word`}
                  </span>
                </button>
              )}

              <button
                type="button"
                className={`pill-toggle ${isSavedDrawerOpen ? 'is-on' : ''}`}
                onClick={onToggleSavedDrawer}
                title="Xem danh sách các khung & từ đã đánh dấu"
              >
                <Bookmark size={14} />
                <span>Đã lưu ({totalDocMarks})</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={`pill-toggle ai-topbar-btn ${isAiDrawerOpen ? 'is-on' : ''}`}
            onClick={onToggleAiDrawer}
            title="Mở sidebar Trợ lý AI"
          >
            <Sparkles size={14} />
            <span>Trợ lý AI</span>
          </button>
        </div>
      </header>

      {/* Row 2: Contextual Reading & Annotation Ribbon */}
      {activeDoc && (
        <div className="reading-ribbon" role="toolbar" aria-label="Công cụ đọc và đánh dấu">
          <div className="ribbon-group">
            <div className="tool-segmented" role="group" aria-label="Chế độ thao tác">
              <button
                type="button"
                className={toolMode === 'select-text' ? 'is-active' : ''}
                onClick={() => onToolModeChange('select-text')}
                title="Quét chuột chọn từ để Bôi đậm hoặc Tô màu"
              >
                <MousePointer size={13} />
                <span>Chọn từ</span>
              </button>
              <button
                type="button"
                className={toolMode === 'frame-painter' ? 'is-active' : ''}
                onClick={() => onToolModeChange('frame-painter')}
                title="Nhấp trực tiếp vào đoạn văn hoặc bảng để đóng khung highlight"
              >
                <Square size={13} />
                <span>Đóng khung</span>
              </button>
            </div>

            <div className="color-swatches" title="Màu đánh dấu">
              {MARK_COLOR_LIST.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`swatch-dot ${activeColor === c.id ? 'is-selected' : ''}`}
                  style={{ backgroundColor: c.swatch }}
                  onClick={() => onActiveColorChange(c.id)}
                  title={`Màu ${c.label}`}
                />
              ))}
            </div>

            {rawPreview && (
              <button
                type="button"
                className={`pill-toggle is-compact ${isSplitViewOpen ? 'is-on' : ''}`}
                onClick={onToggleSplitView}
                title="Xem bản gốc PDF/Ảnh song song với bản chuẩn hóa Word"
              >
                <Columns2 size={13} />
                <span>Xem bản gốc</span>
              </button>
            )}
          </div>

          <div className="ribbon-group ribbon-group-right">
            <div className="compact-search">
              <Search size={13} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm trong tài liệu..."
              />
              {searchQuery && (
                <button type="button" onClick={() => onSearchChange('')} title="Xóa tìm kiếm">
                  <X size={12} />
                </button>
              )}
            </div>

            <button
              type="button"
              className={`pill-toggle is-compact ${showOnlyMarked ? 'is-on' : ''}`}
              onClick={onToggleShowOnlyMarked}
              title="Chỉ hiện các đoạn đã đóng khung hoặc bôi đậm"
            >
              <Eye size={13} />
              <span>Đã đánh dấu</span>
            </button>

            <button
              type="button"
              className={`pill-toggle is-compact ${showAutoHints ? 'is-on' : ''}`}
              onClick={onToggleShowAutoHints}
              title="Bật/tắt vạch gợi ý điểm chính bên lề trái"
            >
              <Sparkles size={13} />
              <span>Gợi ý lề</span>
            </button>

            <div className="font-controls">
              <button type="button" onClick={() => onAdjustFontSize(-1)} title="Thu nhỏ chữ">
                A-
              </button>
              <button type="button" onClick={() => onAdjustFontSize(1)} title="Phóng to chữ">
                A+
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Sheet selector */}
      {activeDoc?.sheetNames && activeDoc.sheetNames.length > 1 && (
        <div className="clean-sheet-bar">
          <button
            type="button"
            className={activeSheetFilter === 'all' ? 'is-active' : ''}
            onClick={() => onSheetFilterChange('all')}
          >
            Tất cả Sheet ({activeDoc.sheetNames.length})
          </button>
          {activeDoc.sheetNames.map((sheet) => (
            <button
              key={sheet}
              type="button"
              className={activeSheetFilter === sheet ? 'is-active' : ''}
              onClick={() => onSheetFilterChange(sheet)}
            >
              {sheet}
            </button>
          ))}
        </div>
      )}

      {/* Frame painter banner */}
      {activeDoc && toolMode === 'frame-painter' && (
        <div className="frame-mode-banner">
          <span>
            Đang bật chế độ <strong>Đóng khung đoạn</strong> — Nhấp vào bất kỳ đoạn văn hoặc bảng nào để đóng/bỏ khung màu.
          </span>
          <button type="button" onClick={() => onToolModeChange('select-text')}>
            Xong
          </button>
        </div>
      )}

      {/* Floating Mini Toolbar on Text Selection */}
      {miniBar && (
        <div
          className="selection-minibar"
          style={{ left: `${miniBar.x}px`, top: `${miniBar.y}px` }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            className="minibar-btn bold-btn"
            onClick={() => applySelectionFormat('bold')}
            title="Chỉ bôi đậm từ/cụm từ này"
          >
            <strong>B</strong> Đậm
          </button>

          <button
            type="button"
            className="minibar-btn"
            onClick={() => applySelectionFormat('bold-highlight', activeColor)}
            title="Bôi đậm kèm tô nền màu đang chọn"
          >
            <strong>B</strong> + Tô màu
          </button>

          <div className="minibar-sep" />

          {MARK_COLOR_LIST.map((c) => (
            <button
              key={c.id}
              type="button"
              className="minibar-color"
              style={{ backgroundColor: c.swatch }}
              onClick={() => applySelectionFormat('highlight', c.id)}
              title={`Tô màu ${c.label}`}
            />
          ))}

          <div className="minibar-sep" />

          <button
            type="button"
            className="minibar-btn"
            onClick={applyFrameFromSelection}
            title="Đóng khung toàn bộ đoạn chứa câu này"
          >
            <Square size={13} /> Khung đoạn
          </button>

          <div className="minibar-sep" />

          <button
            type="button"
            className="minibar-btn"
            onClick={() => handleToggleSpeakSelection(miniBar.selectedText)}
            title={isSpeakingSelection ? 'Dừng đọc' : 'Đọc to đoạn chọn'}
          >
            {isSpeakingSelection ? <Square size={12} /> : <Volume2 size={13} />}
            <span>{isSpeakingSelection ? 'Dừng' : 'Đọc to'}</span>
          </button>

          <div className="minibar-sep" />

          <button
            type="button"
            className="minibar-btn"
            onClick={() => {
              const selected = miniBar.selectedText;
              window.getSelection()?.removeAllRanges();
              setMiniBar(null);
              onAskAiAboutSelection(selected);
            }}
            title="Hỏi AI giải thích đoạn chữ này"
          >
            <Sparkles size={13} /> Hỏi AI
          </button>

          {onCreateTaskFromSelection && (
            <>
              <div className="minibar-sep" />
              <button
                type="button"
                className="minibar-btn"
                onClick={() => {
                  const selected = miniBar.selectedText;
                  window.getSelection()?.removeAllRanges();
                  setMiniBar(null);
                  onCreateTaskFromSelection(selected, 'shared');
                }}
                title="Giao việc cho Sophie"
              >
                <span className="minibar-owner-dot is-sophie" aria-hidden="true" />
                <span>+ Sophie</span>
              </button>
              <button
                type="button"
                className="minibar-btn"
                onClick={() => {
                  const selected = miniBar.selectedText;
                  window.getSelection()?.removeAllRanges();
                  setMiniBar(null);
                  onCreateTaskFromSelection(selected, 'private');
                }}
                title="Giao việc cho Lawrence"
              >
                <span className="minibar-owner-dot is-lawrence" aria-hidden="true" />
                <span>+ Lawrence</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Reading Viewport (normal or Split View) */}
      <div
        className={`clean-viewport ${showSplit ? 'is-split-mode' : ''}`}
        ref={viewportRef}
        onMouseUp={handleMouseUpOnDocument}
      >
        {(isParsingDoc || isReOcrRunning) && (
          <div className="simple-status-box">
            <div className="simple-spinner" />
            <span>
              {isReOcrRunning
                ? 'Đang chạy AI Vision OCR đọc bảng biểu & công thức...'
                : 'Đang chuẩn hóa bố cục tài liệu sang dạng Word...'}
            </span>
          </div>
        )}

        {parseError && <div className="simple-error-box">{parseError}</div>}
        {exportError && <div className="simple-error-box">{exportError}</div>}

        {!activeDoc && !isParsingDoc && (
          <div className="editorial-empty-card">
            <div className="empty-icon-wrap" aria-hidden="true">
              <FileText size={24} strokeWidth={1.6} />
            </div>
            <h1 className="empty-title">Đọc mượt &amp; chuyển mọi tài liệu sang Word</h1>
            <p className="empty-lead">
              Kéo thả hoặc chọn file bất kỳ kể cả <strong>PDF scan &amp; ảnh chụp</strong> — hệ thống tự dựng lại bảng biểu, công thức, ngắt trang thành tờ giấy đọc gọn gàng và xuất sang <strong>.docx</strong> giữ nguyên highlight.
            </p>
            <div className="empty-format-list" aria-label="Định dạng hỗ trợ">
              <span>.pdf</span>
              <span>.png</span>
              <span>.jpg</span>
              <span>.docx</span>
              <span>.doc</span>
              <span>.xlsx</span>
              <span>.xls</span>
              <span>.md</span>
              <span>.txt</span>
            </div>
            <div className="empty-actions">
              <label className="btn-primary">
                <Upload size={15} />
                <span>Chọn file từ máy</span>
                <input
                  type="file"
                  multiple
                  accept=".doc,.docx,.xls,.xlsx,.csv,.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.rtf,.html,.json"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    if (files.length > 0) onUploadFiles(files);
                    e.target.value = '';
                  }}
                />
              </label>
              {hasLibraryFiles && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={onQuickOpenSample}
                >
                  Mở tài liệu mẫu
                </button>
              )}
            </div>

            <div className="empty-feature-grid">
              <div className="empty-feature-item">
                <Layers size={15} />
                <span>Chuẩn hóa bảng biểu &amp; AI Vision OCR</span>
              </div>
              <div className="empty-feature-item">
                <FileDown size={15} />
                <span>Xuất &amp; gộp Word (.docx) giữ highlight</span>
              </div>
              <div className="empty-feature-item">
                <Sparkles size={15} />
                <span>AI streaming, nhớ ngữ cảnh &amp; nhiều file</span>
              </div>
            </div>
          </div>
        )}

        {activeDoc && !showSplit && paperElement}

        {activeDoc && showSplit && rawPreview && (
          <div className="split-reading-grid">
            <section className="original-preview-pane" aria-label="Bản gốc tài liệu">
              <div className="preview-pane-header">
                <span>Bản gốc · {rawPreview.fileName}</span>
                <button
                  type="button"
                  className="icon-btn-sm"
                  onClick={onToggleSplitView}
                  title="Đóng chế độ song song"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="preview-pane-body">
                {rawPreview.mimeType === 'application/pdf' ? (
                  <iframe
                    src={rawPreview.url}
                    title={rawPreview.fileName}
                    className="preview-pdf-frame"
                  />
                ) : (
                  <img
                    src={rawPreview.url}
                    alt={rawPreview.fileName}
                    className="preview-image"
                  />
                )}
              </div>
            </section>
            <section className="split-paper-pane">{paperElement}</section>
          </div>
        )}
      </div>

      {activeDoc && visibleBlocks.length > 0 && (
        <aside className="doc-minimap" aria-label="Bản đồ vị trí đánh dấu">
          <div
            className="doc-minimap-indicator"
            style={{ top: `${currentReadPct}%` }}
          />
          {minimapTicks.map((tick) => (
            <button
              key={tick.id}
              type="button"
              className="doc-minimap-tick"
              style={{
                top: `${Math.max(1, Math.min(99, tick.ratio * 100))}%`,
                backgroundColor: tick.color,
              }}
              title={tick.label}
              aria-label={`Chuyển đến: ${tick.label}`}
              onClick={() => {
                const el = document.getElementById(`doc-block-${tick.blockId}`);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
            />
          ))}
        </aside>
      )}
    </main>
  );
}
