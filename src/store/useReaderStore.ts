import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AIGroundingMode,
  AIMessage,
  AIProviderId,
  BlockFrameMark,
  FolderTreeNode,
  InlineMarkStyle,
  InlineTextMark,
  MarkColor,
  ParsedDocument,
} from '../types/document.ts';
import {
  deleteChatFromDb,
  deleteDocumentFromDb,
  saveChatToDb,
  saveDocumentToDb,
} from '../services/sessionDb.ts';

export type ActiveToolMode = 'select-text' | 'frame-painter';
export type AIMultiDocScope = 'current' | 'all-open';

export interface RawPreviewInfo {
  url: string;
  mimeType: string;
  fileName: string;
}

interface ReaderState {
  // Library & open docs
  corpusDirInput: string;
  libraryTree: FolderTreeNode | null;
  libraryTotalFiles: number;
  isLoadingTree: boolean;
  treeError: string | null;

  openDocs: ParsedDocument[];
  activeDocId: string | null;
  isParsingDoc: boolean;
  parseError: string | null;

  // Layout toggles
  isLeftSidebarOpen: boolean;
  isSavedDrawerOpen: boolean;
  isAiDrawerOpen: boolean;
  isSplitViewOpen: boolean;

  // Runtime preview URLs for original PDF / Image Split View (backed by IndexedDB rawFiles)
  rawPreviewUrls: Record<string, RawPreviewInfo>;

  // AI settings & persistent chat history
  aiProvider: AIProviderId;
  aiGroundingMode: AIGroundingMode;
  aiMultiDocScope: AIMultiDocScope;
  aiPendingSelection: string | null;
  messagesByDoc: Record<string, AIMessage[]>;

  // Clean reading controls
  searchQuery: string;
  showOnlyMarked: boolean;
  showAutoHints: boolean;
  fontSizeStep: number;
  activeBlockId: string | null;
  activeSheetFilter: string | 'all';
  readProgressByDoc: Record<string, number>;

  // User manual tool mode
  toolMode: ActiveToolMode;
  activeColor: MarkColor;

  // Persisted manual marks
  frameMarks: BlockFrameMark[];
  inlineMarks: InlineTextMark[];

  // Actions
  setCorpusDirInput: (dir: string) => void;
  setLibraryTree: (tree: FolderTreeNode | null, totalFiles: number, rootPath?: string) => void;
  setLoadingTree: (loading: boolean, error?: string | null) => void;

  hydrateFromDb: (
    docs: ParsedDocument[],
    chats: Record<string, AIMessage[]>
  ) => void;
  addOrActivateDocuments: (docs: ParsedDocument[]) => void;
  replaceDocument: (doc: ParsedDocument) => void;
  setActiveDocId: (docId: string) => void;
  closeDocument: (docId: string) => void;
  setParsingDoc: (loading: boolean, error?: string | null) => void;

  toggleLeftSidebar: () => void;
  setSavedDrawerOpen: (open: boolean) => void;
  setAiDrawerOpen: (open: boolean) => void;
  toggleSplitView: () => void;
  setSplitViewOpen: (open: boolean) => void;

  setRawPreviewUrl: (docId: string, info: RawPreviewInfo) => void;
  clearRawPreviewUrl: (docId: string) => void;

  setAiProvider: (provider: AIProviderId) => void;
  setAiGroundingMode: (mode: AIGroundingMode) => void;
  setAiMultiDocScope: (scope: AIMultiDocScope) => void;
  setAiPendingSelection: (text: string | null) => void;
  appendChatMessage: (docId: string, msg: AIMessage) => void;
  updateChatMessage: (
    docId: string,
    msgId: string,
    updater: (prev: AIMessage) => AIMessage,
    persistNow?: boolean
  ) => void;
  clearChatMessages: (docId: string) => void;

  applyAiFrames: (
    docId: string,
    frames: Array<{ blockId: string; note?: string }>,
    color?: MarkColor
  ) => void;

  setSearchQuery: (q: string) => void;
  toggleShowOnlyMarked: () => void;
  toggleShowAutoHints: () => void;
  adjustFontSize: (delta: number) => void;
  setActiveBlockId: (blockId: string | null) => void;
  setActiveSheetFilter: (sheet: string | 'all') => void;
  setReadProgress: (docId: string, pct: number) => void;

  setToolMode: (mode: ActiveToolMode) => void;
  setActiveColor: (color: MarkColor) => void;

  // Frame highlight actions
  toggleFrameMark: (docId: string, blockId: string, color?: MarkColor) => void;
  updateFrameNote: (id: string, note: string) => void;
  removeFrameMark: (id: string) => void;

  // Inline word bold / highlight actions
  addInlineMark: (payload: {
    docId: string;
    blockId: string;
    text: string;
    style: InlineMarkStyle;
    color: MarkColor;
  }) => void;
  removeInlineMark: (id: string) => void;
  clearDocMarks: (docId: string) => void;
}

export const useReaderStore = create<ReaderState>()(
  persist(
    (set, get) => ({
      corpusDirInput: '',
      libraryTree: null,
      libraryTotalFiles: 0,
      isLoadingTree: false,
      treeError: null,

      openDocs: [],
      activeDocId: null,
      isParsingDoc: false,
      parseError: null,

      isLeftSidebarOpen: true,
      isSavedDrawerOpen: false,
      isAiDrawerOpen: true,
      isSplitViewOpen: false,

      rawPreviewUrls: {},

      aiProvider: 'gemini-3.8-flash',
      aiGroundingMode: 'internal-only',
      aiMultiDocScope: 'current',
      aiPendingSelection: null,
      messagesByDoc: {},

      searchQuery: '',
      showOnlyMarked: false,
      showAutoHints: false,
      fontSizeStep: 0,
      activeBlockId: null,
      activeSheetFilter: 'all',
      readProgressByDoc: {},

      toolMode: 'select-text',
      activeColor: 'yellow',

      frameMarks: [],
      inlineMarks: [],

      setCorpusDirInput: (dir) => set({ corpusDirInput: dir }),
      setLibraryTree: (tree, totalFiles, rootPath) =>
        set((state) => ({
          libraryTree: tree,
          libraryTotalFiles: totalFiles,
          corpusDirInput: rootPath ?? state.corpusDirInput,
          treeError: null,
        })),
      setLoadingTree: (loading, error = null) =>
        set({ isLoadingTree: loading, treeError: error }),

      hydrateFromDb: (docs, chats) =>
        set((state) => {
          const mergedDocs = [...state.openDocs];
          for (const doc of docs) {
            if (!mergedDocs.some((d) => d.id === doc.id)) {
              mergedDocs.push(doc);
            }
          }
          const hasStoredActive =
            state.activeDocId &&
            mergedDocs.some((d) => d.id === state.activeDocId);
          const nextActiveId = hasStoredActive
            ? state.activeDocId
            : mergedDocs[0]?.id ?? null;

          return {
            openDocs: mergedDocs,
            activeDocId: nextActiveId,
            messagesByDoc: { ...chats, ...state.messagesByDoc },
          };
        }),

      addOrActivateDocuments: (docs) =>
        set((state) => {
          if (docs.length === 0) return state;
          const nextDocs = [...state.openDocs];
          for (const doc of docs) {
            const existingIdx = nextDocs.findIndex((d) => d.id === doc.id);
            if (existingIdx >= 0) {
              nextDocs[existingIdx] = doc;
            } else {
              nextDocs.push(doc);
            }
            void saveDocumentToDb(doc);
          }
          return {
            openDocs: nextDocs,
            activeDocId: docs[0].id,
            activeBlockId: null,
            activeSheetFilter: 'all',
            showOnlyMarked: false,
            parseError: null,
          };
        }),

      replaceDocument: (doc) =>
        set((state) => {
          const nextDocs = state.openDocs.map((d) =>
            d.id === doc.id ? doc : d
          );
          void saveDocumentToDb(doc);
          return { openDocs: nextDocs, parseError: null };
        }),

      setActiveDocId: (docId) =>
        set({
          activeDocId: docId,
          activeBlockId: null,
          activeSheetFilter: 'all',
          showOnlyMarked: false,
        }),

      closeDocument: (docId) => {
        const existingPreview = get().rawPreviewUrls[docId];
        if (existingPreview) {
          URL.revokeObjectURL(existingPreview.url);
        }
        void deleteDocumentFromDb(docId);

        set((state) => {
          const remaining = state.openDocs.filter((d) => d.id !== docId);
          const nextActive =
            state.activeDocId === docId
              ? remaining[remaining.length - 1]?.id ?? null
              : state.activeDocId;
          const nextPreviews = { ...state.rawPreviewUrls };
          delete nextPreviews[docId];
          return {
            openDocs: remaining,
            activeDocId: nextActive,
            activeBlockId: null,
            rawPreviewUrls: nextPreviews,
          };
        });
      },

      setParsingDoc: (loading, error = null) =>
        set({ isParsingDoc: loading, parseError: error }),

      toggleLeftSidebar: () =>
        set((state) => ({ isLeftSidebarOpen: !state.isLeftSidebarOpen })),
      setSavedDrawerOpen: (open) =>
        set((state) => ({
          isSavedDrawerOpen: open,
          isAiDrawerOpen: open ? false : state.isAiDrawerOpen,
        })),
      setAiDrawerOpen: (open) =>
        set((state) => ({
          isAiDrawerOpen: open,
          isSavedDrawerOpen: open ? false : state.isSavedDrawerOpen,
        })),
      toggleSplitView: () =>
        set((state) => ({ isSplitViewOpen: !state.isSplitViewOpen })),
      setSplitViewOpen: (open) => set({ isSplitViewOpen: open }),

      setRawPreviewUrl: (docId, info) =>
        set((state) => {
          const prev = state.rawPreviewUrls[docId];
          if (prev && prev.url !== info.url) {
            URL.revokeObjectURL(prev.url);
          }
          return {
            rawPreviewUrls: { ...state.rawPreviewUrls, [docId]: info },
          };
        }),

      clearRawPreviewUrl: (docId) =>
        set((state) => {
          const prev = state.rawPreviewUrls[docId];
          if (prev) URL.revokeObjectURL(prev.url);
          const next = { ...state.rawPreviewUrls };
          delete next[docId];
          return { rawPreviewUrls: next };
        }),

      setAiProvider: (provider) => set({ aiProvider: provider }),
      setAiGroundingMode: (mode) => set({ aiGroundingMode: mode }),
      setAiMultiDocScope: (scope) => set({ aiMultiDocScope: scope }),
      setAiPendingSelection: (text) => set({ aiPendingSelection: text }),

      appendChatMessage: (docId, msg) =>
        set((state) => {
          const nextList = [...(state.messagesByDoc[docId] ?? []), msg];
          if (!msg.isStreaming) {
            void saveChatToDb(docId, nextList);
          }
          return {
            messagesByDoc: { ...state.messagesByDoc, [docId]: nextList },
          };
        }),

      updateChatMessage: (docId, msgId, updater, persistNow = false) =>
        set((state) => {
          const current = state.messagesByDoc[docId] ?? [];
          const nextList = current.map((m) => (m.id === msgId ? updater(m) : m));
          if (persistNow) {
            void saveChatToDb(docId, nextList);
          }
          return {
            messagesByDoc: { ...state.messagesByDoc, [docId]: nextList },
          };
        }),

      clearChatMessages: (docId) => {
        void deleteChatFromDb(docId);
        set((state) => ({
          messagesByDoc: { ...state.messagesByDoc, [docId]: [] },
        }));
      },

      applyAiFrames: (docId, frames, color) =>
        set((state) => {
          const chosenColor = color ?? state.activeColor;
          const nextFrames = [...state.frameMarks];
          for (const f of frames) {
            const existingIdx = nextFrames.findIndex(
              (item) => item.docId === docId && item.blockId === f.blockId
            );
            if (existingIdx >= 0) {
              if (f.note && !nextFrames[existingIdx].note) {
                nextFrames[existingIdx] = {
                  ...nextFrames[existingIdx],
                  note: f.note,
                };
              }
            } else {
              nextFrames.unshift({
                id: `frm-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                docId,
                blockId: f.blockId,
                color: chosenColor,
                note: f.note,
                createdAt: new Date().toISOString(),
              });
            }
          }
          return { frameMarks: nextFrames };
        }),

      setSearchQuery: (q) => set({ searchQuery: q }),
      toggleShowOnlyMarked: () =>
        set((state) => ({ showOnlyMarked: !state.showOnlyMarked })),
      toggleShowAutoHints: () =>
        set((state) => ({ showAutoHints: !state.showAutoHints })),
      adjustFontSize: (delta) =>
        set((state) => ({
          fontSizeStep: Math.min(4, Math.max(-1, state.fontSizeStep + delta)),
        })),
      setActiveBlockId: (blockId) => set({ activeBlockId: blockId }),
      setActiveSheetFilter: (sheet) => set({ activeSheetFilter: sheet }),
      setReadProgress: (docId, pct) => {
        const clamped = Math.min(100, Math.max(0, Math.round(pct)));
        if (get().readProgressByDoc[docId] === clamped) return;
        set((state) => ({
          readProgressByDoc: {
            ...state.readProgressByDoc,
            [docId]: clamped,
          },
        }));
      },

      setToolMode: (mode) => set({ toolMode: mode }),
      setActiveColor: (color) => set({ activeColor: color }),

      toggleFrameMark: (docId, blockId, color) =>
        set((state) => {
          const chosenColor = color ?? state.activeColor;
          const existing = state.frameMarks.find(
            (f) => f.docId === docId && f.blockId === blockId
          );
          if (existing) {
            if (existing.color === chosenColor) {
              return {
                frameMarks: state.frameMarks.filter((f) => f.id !== existing.id),
              };
            }
            return {
              frameMarks: state.frameMarks.map((f) =>
                f.id === existing.id ? { ...f, color: chosenColor } : f
              ),
            };
          }
          return {
            frameMarks: [
              {
                id: `frm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                docId,
                blockId,
                color: chosenColor,
                createdAt: new Date().toISOString(),
              },
              ...state.frameMarks,
            ],
          };
        }),

      updateFrameNote: (id, note) =>
        set((state) => ({
          frameMarks: state.frameMarks.map((f) =>
            f.id === id ? { ...f, note } : f
          ),
        })),

      removeFrameMark: (id) =>
        set((state) => ({
          frameMarks: state.frameMarks.filter((f) => f.id !== id),
        })),

      addInlineMark: ({ docId, blockId, text, style, color }) =>
        set((state) => {
          const clean = text.trim();
          if (!clean) return state;
          const existing = state.inlineMarks.find(
            (m) =>
              m.docId === docId &&
              m.blockId === blockId &&
              m.text.toLowerCase() === clean.toLowerCase()
          );
          if (existing) {
            if (existing.style === style && (style === 'bold' || existing.color === color)) {
              return {
                inlineMarks: state.inlineMarks.filter((m) => m.id !== existing.id),
              };
            }
            return {
              inlineMarks: state.inlineMarks.map((m) =>
                m.id === existing.id ? { ...m, style, color } : m
              ),
            };
          }
          return {
            inlineMarks: [
              {
                id: `inl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                docId,
                blockId,
                text: clean,
                style,
                color,
                createdAt: new Date().toISOString(),
              },
              ...state.inlineMarks,
            ],
          };
        }),

      removeInlineMark: (id) =>
        set((state) => ({
          inlineMarks: state.inlineMarks.filter((m) => m.id !== id),
        })),

      clearDocMarks: (docId) =>
        set((state) => ({
          frameMarks: state.frameMarks.filter((f) => f.docId !== docId),
          inlineMarks: state.inlineMarks.filter((m) => m.docId !== docId),
        })),
    }),
    {
      name: 'doclens-minimal-reader-v2',
      partialize: (state) => ({
        frameMarks: state.frameMarks,
        inlineMarks: state.inlineMarks,
        corpusDirInput: state.corpusDirInput,
        activeDocId: state.activeDocId,
        fontSizeStep: state.fontSizeStep,
        activeColor: state.activeColor,
        aiProvider: state.aiProvider,
        aiGroundingMode: state.aiGroundingMode,
        aiMultiDocScope: state.aiMultiDocScope,
        readProgressByDoc: state.readProgressByDoc,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const allowed: AIProviderId[] = [
          'gemini-3.8-flash',
          'gemini-4-hydrogen',
          'gemini-3.5-flash-lite',
          'groq-qwen3.8',
          'groq-gpt-oss-120b',
          'cerebras-gpt-oss-120b',
          'openrouter-free',
          'openrouter-nemotron-ultra',
          'mistral-large',
          'ollama-local',
        ];
        if (!allowed.includes(state.aiProvider)) {
          state.setAiProvider('gemini-3.8-flash');
        }
      },
    }
  )
);
