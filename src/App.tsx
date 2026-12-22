import { useCallback, useEffect } from 'react';
import { LibrarySidebar } from './components/LibrarySidebar.tsx';
import { ReadingCanvas } from './components/ReadingCanvas.tsx';
import { SavedMarksDrawer } from './components/DeepDivePanel.tsx';
import { AiAssistantDrawer } from './components/AiAssistantDrawer.tsx';
import {
  fetchLibraryTree,
  openLocalDocument,
  uploadDocuments,
} from './services/documentApi.ts';
import { useReaderStore } from './store/useReaderStore.ts';
import type { FolderTreeNode } from './types/document.ts';

function findFirstGuideDocPath(node: FolderTreeNode | null): string | null {
  if (!node) return null;
  if (!node.isDirectory) {
    if (
      node.name.toLowerCase().includes('tai lieu hd') ||
      node.name.toLowerCase().includes('a110')
    ) {
      return node.path;
    }
    return null;
  }
  for (const child of node.children ?? []) {
    const hit = findFirstGuideDocPath(child);
    if (hit) return hit;
  }
  return null;
}

function findAnyFirstFilePath(node: FolderTreeNode | null): string | null {
  if (!node) return null;
  if (!node.isDirectory) return node.path;
  for (const child of node.children ?? []) {
    const hit = findAnyFirstFilePath(child);
    if (hit) return hit;
  }
  return null;
}

export function App() {
  const corpusDirInput = useReaderStore((s) => s.corpusDirInput);
  const libraryTree = useReaderStore((s) => s.libraryTree);
  const libraryTotalFiles = useReaderStore((s) => s.libraryTotalFiles);
  const isLoadingTree = useReaderStore((s) => s.isLoadingTree);
  const treeError = useReaderStore((s) => s.treeError);

  const openDocs = useReaderStore((s) => s.openDocs);
  const activeDocId = useReaderStore((s) => s.activeDocId);
  const isParsingDoc = useReaderStore((s) => s.isParsingDoc);
  const parseError = useReaderStore((s) => s.parseError);

  const isLeftSidebarOpen = useReaderStore((s) => s.isLeftSidebarOpen);
  const isSavedDrawerOpen = useReaderStore((s) => s.isSavedDrawerOpen);
  const isAiDrawerOpen = useReaderStore((s) => s.isAiDrawerOpen);

  const aiProvider = useReaderStore((s) => s.aiProvider);
  const aiApiKeys = useReaderStore((s) => s.aiApiKeys);
  const ollamaModel = useReaderStore((s) => s.ollamaModel);
  const aiPendingSelection = useReaderStore((s) => s.aiPendingSelection);

  const searchQuery = useReaderStore((s) => s.searchQuery);
  const showOnlyMarked = useReaderStore((s) => s.showOnlyMarked);
  const showAutoHints = useReaderStore((s) => s.showAutoHints);
  const fontSizeStep = useReaderStore((s) => s.fontSizeStep);
  const activeBlockId = useReaderStore((s) => s.activeBlockId);
  const activeSheetFilter = useReaderStore((s) => s.activeSheetFilter);

  const toolMode = useReaderStore((s) => s.toolMode);
  const activeColor = useReaderStore((s) => s.activeColor);
  const frameMarks = useReaderStore((s) => s.frameMarks);
  const inlineMarks = useReaderStore((s) => s.inlineMarks);

  const setCorpusDirInput = useReaderStore((s) => s.setCorpusDirInput);
  const setLibraryTree = useReaderStore((s) => s.setLibraryTree);
  const setLoadingTree = useReaderStore((s) => s.setLoadingTree);
  const addOrActivateDocuments = useReaderStore((s) => s.addOrActivateDocuments);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);
  const closeDocument = useReaderStore((s) => s.closeDocument);
  const setParsingDoc = useReaderStore((s) => s.setParsingDoc);

  const toggleLeftSidebar = useReaderStore((s) => s.toggleLeftSidebar);
  const setSavedDrawerOpen = useReaderStore((s) => s.setSavedDrawerOpen);
  const setAiDrawerOpen = useReaderStore((s) => s.setAiDrawerOpen);
  const setAiProvider = useReaderStore((s) => s.setAiProvider);
  const setAiApiKey = useReaderStore((s) => s.setAiApiKey);
  const setOllamaModel = useReaderStore((s) => s.setOllamaModel);
  const setAiPendingSelection = useReaderStore((s) => s.setAiPendingSelection);
  const applyAiFrames = useReaderStore((s) => s.applyAiFrames);

  const setSearchQuery = useReaderStore((s) => s.setSearchQuery);
  const toggleShowOnlyMarked = useReaderStore((s) => s.toggleShowOnlyMarked);
  const toggleShowAutoHints = useReaderStore((s) => s.toggleShowAutoHints);
  const adjustFontSize = useReaderStore((s) => s.adjustFontSize);
  const setActiveBlockId = useReaderStore((s) => s.setActiveBlockId);
  const setActiveSheetFilter = useReaderStore((s) => s.setActiveSheetFilter);

  const setToolMode = useReaderStore((s) => s.setToolMode);
  const setActiveColor = useReaderStore((s) => s.setActiveColor);
  const toggleFrameMark = useReaderStore((s) => s.toggleFrameMark);
  const updateFrameNote = useReaderStore((s) => s.updateFrameNote);
  const removeFrameMark = useReaderStore((s) => s.removeFrameMark);
  const addInlineMark = useReaderStore((s) => s.addInlineMark);
  const removeInlineMark = useReaderStore((s) => s.removeInlineMark);
  const clearDocMarks = useReaderStore((s) => s.clearDocMarks);

  const activeDoc = openDocs.find((d) => d.id === activeDocId) ?? null;

  const loadCorpusDirectory = useCallback(
    async (dirToLoad?: string) => {
      setLoadingTree(true, null);
      try {
        const res = await fetchLibraryTree(dirToLoad);
        setLibraryTree(res.tree, res.totalFiles, res.rootPath);
        setLoadingTree(false, null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể kết nối thư mục.';
        setLoadingTree(false, msg);
      }
    },
    [setLibraryTree, setLoadingTree]
  );

  useEffect(() => {
    void loadCorpusDirectory(corpusDirInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenLocalFile = async (filePath: string) => {
    const existing = openDocs.find((d) => d.filePath === filePath);
    if (existing) {
      setActiveDocId(existing.id);
      return;
    }

    setParsingDoc(true, null);
    try {
      const doc = await openLocalDocument(filePath);
      addOrActivateDocuments([doc]);
      setParsingDoc(false, null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi đọc tài liệu.';
      setParsingDoc(false, msg);
    }
  };

  const handleUploadFiles = async (files: File[]) => {
    setParsingDoc(true, null);
    try {
      const res = await uploadDocuments(files);
      if (res.documents.length > 0) {
        addOrActivateDocuments(res.documents);
      }
      if (res.errors.length > 0) {
        setParsingDoc(
          false,
          `Một số file không đọc được: ${res.errors.map((e) => `${e.fileName} (${e.message})`).join('; ')}`
        );
      } else {
        setParsingDoc(false, null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi tải file lên.';
      setParsingDoc(false, msg);
    }
  };

  const handleQuickOpenSample = () => {
    const target =
      findFirstGuideDocPath(libraryTree) ?? findAnyFirstFilePath(libraryTree);
    if (target) {
      void handleOpenLocalFile(target);
    }
  };

  const handleJumpToBlock = (blockId: string) => {
    if (showOnlyMarked) {
      toggleShowOnlyMarked();
    }
    setActiveBlockId(null);
    window.requestAnimationFrame(() => {
      setActiveBlockId(blockId);
    });
  };

  const hasRightDrawer = Boolean((isSavedDrawerOpen && activeDoc) || isAiDrawerOpen);

  return (
    <div
      className={`minimal-layout ${isLeftSidebarOpen ? 'has-left' : ''} ${
        hasRightDrawer ? 'has-right' : ''
      }`}
    >
      {isLeftSidebarOpen && (
        <LibrarySidebar
          corpusDirInput={corpusDirInput}
          onCorpusDirChange={setCorpusDirInput}
          onReloadCorpus={() => void loadCorpusDirectory(corpusDirInput)}
          tree={libraryTree}
          totalFiles={libraryTotalFiles}
          isLoadingTree={isLoadingTree}
          treeError={treeError}
          activeDoc={activeDoc}
          onSelectLocalFile={(p) => void handleOpenLocalFile(p)}
          onUploadFiles={(files) => void handleUploadFiles(files)}
          onJumpToBlock={handleJumpToBlock}
          onCollapseSidebar={toggleLeftSidebar}
        />
      )}

      <ReadingCanvas
        isLeftSidebarOpen={isLeftSidebarOpen}
        onOpenLeftSidebar={toggleLeftSidebar}
        isSavedDrawerOpen={isSavedDrawerOpen}
        onToggleSavedDrawer={() => setSavedDrawerOpen(!isSavedDrawerOpen)}
        isAiDrawerOpen={isAiDrawerOpen}
        onToggleAiDrawer={() => setAiDrawerOpen(!isAiDrawerOpen)}
        onAskAiAboutSelection={(text) => {
          setAiPendingSelection(text);
          setAiDrawerOpen(true);
        }}
        openDocs={openDocs}
        activeDoc={activeDoc}
        isParsingDoc={isParsingDoc}
        parseError={parseError}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showOnlyMarked={showOnlyMarked}
        onToggleShowOnlyMarked={toggleShowOnlyMarked}
        showAutoHints={showAutoHints}
        onToggleShowAutoHints={toggleShowAutoHints}
        fontSizeStep={fontSizeStep}
        onAdjustFontSize={adjustFontSize}
        activeBlockId={activeBlockId}
        activeSheetFilter={activeSheetFilter}
        onSheetFilterChange={setActiveSheetFilter}
        toolMode={toolMode}
        onToolModeChange={setToolMode}
        activeColor={activeColor}
        onActiveColorChange={setActiveColor}
        frameMarks={frameMarks}
        inlineMarks={inlineMarks}
        onToggleFrameMark={toggleFrameMark}
        onAddInlineMark={addInlineMark}
        onRemoveInlineMark={removeInlineMark}
        onSelectOpenDoc={setActiveDocId}
        onCloseOpenDoc={closeDocument}
        onUploadFiles={(files) => void handleUploadFiles(files)}
        onQuickOpenSample={handleQuickOpenSample}
      />

      {isSavedDrawerOpen && activeDoc && (
        <SavedMarksDrawer
          activeDoc={activeDoc}
          frameMarks={frameMarks}
          inlineMarks={inlineMarks}
          onClose={() => setSavedDrawerOpen(false)}
          onJumpToBlock={handleJumpToBlock}
          onUpdateFrameNote={updateFrameNote}
          onRemoveFrameMark={removeFrameMark}
          onRemoveInlineMark={removeInlineMark}
          onClearAll={() => clearDocMarks(activeDoc.id)}
        />
      )}

      {isAiDrawerOpen && (
        <AiAssistantDrawer
          activeDoc={activeDoc}
          provider={aiProvider}
          apiKeys={aiApiKeys}
          ollamaModel={ollamaModel}
          activeColor={activeColor}
          pendingSelection={aiPendingSelection}
          onClearPendingSelection={() => setAiPendingSelection(null)}
          onProviderChange={setAiProvider}
          onApiKeyChange={setAiApiKey}
          onOllamaModelChange={setOllamaModel}
          onApplyAiFrames={applyAiFrames}
          onJumpToBlock={handleJumpToBlock}
          onClose={() => setAiDrawerOpen(false)}
        />
      )}
    </div>
  );
}
