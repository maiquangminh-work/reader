import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AIGroundingMode,
  AIProviderId,
  BlockFrameMark,
  FolderTreeNode,
  InlineMarkStyle,
  InlineTextMark,
  MarkColor,
  ParsedDocument,
} from '../types/document.ts';

export type ActiveToolMode = 'select-text' | 'frame-painter';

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

  // Layout toggles (minimalist by default)
  isLeftSidebarOpen: boolean;
  isSavedDrawerOpen: boolean;
  isAiDrawerOpen: boolean;

  // AI settings (keys live strictly in server reader/.env)
  aiProvider: AIProviderId;
  aiGroundingMode: AIGroundingMode;
  aiPendingSelection: string | null;

  // Clean reading controls
  searchQuery: string;
  showOnlyMarked: boolean;
  showAutoHints: boolean; // OFF by default so the document starts 100% clean
  fontSizeStep: number;
  activeBlockId: string | null;
  activeSheetFilter: string | 'all';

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

  addOrActivateDocuments: (docs: ParsedDocument[]) => void;
  setActiveDocId: (docId: string) => void;
  closeDocument: (docId: string) => void;
  setParsingDoc: (loading: boolean, error?: string | null) => void;

  toggleLeftSidebar: () => void;
  setSavedDrawerOpen: (open: boolean) => void;
  setAiDrawerOpen: (open: boolean) => void;
  setAiProvider: (provider: AIProviderId) => void;
  setAiGroundingMode: (mode: AIGroundingMode) => void;
  setAiPendingSelection: (text: string | null) => void;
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
    (set) => ({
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

      aiProvider: 'gemini-3.8-flash',
      aiGroundingMode: 'internal-only',
      aiPendingSelection: null,

      searchQuery: '',
      showOnlyMarked: false,
      showAutoHints: false,
      fontSizeStep: 0,
      activeBlockId: null,
      activeSheetFilter: 'all',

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

      setActiveDocId: (docId) =>
        set({
          activeDocId: docId,
          activeBlockId: null,
          activeSheetFilter: 'all',
          showOnlyMarked: false,
        }),

      closeDocument: (docId) =>
        set((state) => {
          const remaining = state.openDocs.filter((d) => d.id !== docId);
          const nextActive =
            state.activeDocId === docId
              ? remaining[remaining.length - 1]?.id ?? null
              : state.activeDocId;
          return {
            openDocs: remaining,
            activeDocId: nextActive,
            activeBlockId: null,
          };
        }),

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
      setAiProvider: (provider) => set({ aiProvider: provider }),
      setAiGroundingMode: (mode) => set({ aiGroundingMode: mode }),
      setAiPendingSelection: (text) => set({ aiPendingSelection: text }),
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

      setToolMode: (mode) => set({ toolMode: mode }),
      setActiveColor: (color) => set({ activeColor: color }),

      toggleFrameMark: (docId, blockId, color) =>
        set((state) => {
          const chosenColor = color ?? state.activeColor;
          const existing = state.frameMarks.find(
            (f) => f.docId === docId && f.blockId === blockId
          );
          if (existing) {
            // If clicking with the same color, toggle it off; if different color, update color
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
          // Update if exact same text in same block already marked, or toggle off if identical style & color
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
        fontSizeStep: state.fontSizeStep,
        activeColor: state.activeColor,
        aiProvider: state.aiProvider,
        aiGroundingMode: state.aiGroundingMode,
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
