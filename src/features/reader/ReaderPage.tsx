import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LibrarySidebar } from '../../components/LibrarySidebar.tsx';
import { ReadingCanvas } from '../../components/ReadingCanvas.tsx';
import { SavedMarksDrawer } from '../../components/DeepDivePanel.tsx';
import { AiAssistantDrawer } from '../../components/AiAssistantDrawer.tsx';
import { getProfileName, type VisibilityMode } from '../../shared/config/appConfig.ts';
import { getLocalTodayKey, useTasksStore } from '../tasks/useTasksStore.ts';
import {
  fetchLibraryTree,
  openLocalDocument,
  uploadDocuments,
} from '../../services/documentApi.ts';
import {
  loadAllChatsFromDb,
  loadAllRawFilesFromDb,
  loadRawFileFromDb,
  loadSavedDocuments,
  saveRawFileToDb,
} from '../../services/sessionDb.ts';
import { useReaderStore } from '../../store/useReaderStore.ts';
import type { FolderTreeNode } from '../../types/document.ts';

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

function isPreviewableFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    file.type === 'application/pdf' ||
    file.type.startsWith('image/') ||
    /\.(pdf|png|jpg|jpeg|webp)$/i.test(lower)
  );
}

function guessMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function ReaderPage() {
  const [isReOcrRunning, setIsReOcrRunning] = useState(false);
  const [taskToast, setTaskToast] = useState<string | null>(null);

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
  const isSplitViewOpen = useReaderStore((s) => s.isSplitViewOpen);
  const rawPreviewUrls = useReaderStore((s) => s.rawPreviewUrls);

  const aiProvider = useReaderStore((s) => s.aiProvider);
  const aiGroundingMode = useReaderStore((s) => s.aiGroundingMode);
  const aiMultiDocScope = useReaderStore((s) => s.aiMultiDocScope);
  const aiPendingSelection = useReaderStore((s) => s.aiPendingSelection);
  const messagesByDoc = useReaderStore((s) => s.messagesByDoc);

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
  const hydrateFromDb = useReaderStore((s) => s.hydrateFromDb);
  const addOrActivateDocuments = useReaderStore((s) => s.addOrActivateDocuments);
  const replaceDocument = useReaderStore((s) => s.replaceDocument);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);
  const closeDocument = useReaderStore((s) => s.closeDocument);
  const setParsingDoc = useReaderStore((s) => s.setParsingDoc);

  const toggleLeftSidebar = useReaderStore((s) => s.toggleLeftSidebar);
  const setSavedDrawerOpen = useReaderStore((s) => s.setSavedDrawerOpen);
  const setAiDrawerOpen = useReaderStore((s) => s.setAiDrawerOpen);
  const toggleSplitView = useReaderStore((s) => s.toggleSplitView);
  const setRawPreviewUrl = useReaderStore((s) => s.setRawPreviewUrl);

  const setAiProvider = useReaderStore((s) => s.setAiProvider);
  const setAiGroundingMode = useReaderStore((s) => s.setAiGroundingMode);
  const setAiMultiDocScope = useReaderStore((s) => s.setAiMultiDocScope);
  const setAiPendingSelection = useReaderStore((s) => s.setAiPendingSelection);
  const appendChatMessage = useReaderStore((s) => s.appendChatMessage);
  const updateChatMessage = useReaderStore((s) => s.updateChatMessage);
  const clearChatMessages = useReaderStore((s) => s.clearChatMessages);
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
    let cancelled = false;
    void (async () => {
      const [docs, chats, rawFiles] = await Promise.all([
        loadSavedDocuments(),
        loadAllChatsFromDb(),
        loadAllRawFilesFromDb(),
      ]);
      if (cancelled) return;
      if (docs.length > 0 || Object.keys(chats).length > 0) {
        hydrateFromDb(docs, chats);
      }
      for (const raw of rawFiles) {
        const url = URL.createObjectURL(raw.blob);
        setRawPreviewUrl(raw.docId, {
          url,
          mimeType: raw.mimeType,
          fileName: raw.fileName,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        for (const doc of res.documents) {
          const matchedFile = files.find(
            (f) => f.name === doc.fileName && f.size === doc.fileSize
          );
          if (matchedFile && isPreviewableFile(matchedFile)) {
            const mimeType = guessMimeType(matchedFile);
            const url = URL.createObjectURL(matchedFile);
            setRawPreviewUrl(doc.id, {
              url,
              mimeType,
              fileName: matchedFile.name,
            });
            void saveRawFileToDb(doc.id, matchedFile, mimeType, matchedFile.name);
          }
        }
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

  const handleReOcrActiveDoc = async () => {
    if (!activeDoc || isReOcrRunning) return;
    setIsReOcrRunning(true);
    setParsingDoc(false, null);
    try {
      const stored = await loadRawFileFromDb(activeDoc.id);
      if (!stored) {
        setParsingDoc(
          false,
          'Không tìm thấy bản gốc PDF/ảnh trong bộ nhớ trình duyệt để chạy lại AI Vision. Hãy tải lại file này.'
        );
        return;
      }
      const file = new File([stored.blob], stored.fileName, {
        type: stored.mimeType,
      });
      const res = await uploadDocuments([file], { forceVisionOcr: true });
      if (res.documents.length > 0) {
        const updated = {
          ...res.documents[0],
          id: activeDoc.id,
        };
        replaceDocument(updated);
      } else if (res.errors.length > 0) {
        setParsingDoc(false, res.errors[0].message);
      }
    } catch (err) {
      setParsingDoc(
        false,
        err instanceof Error ? err.message : 'Không thể chạy AI Vision OCR.'
      );
    } finally {
      setIsReOcrRunning(false);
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
  const activeRawPreview = activeDoc ? rawPreviewUrls[activeDoc.id] ?? null : null;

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
        onCreateTaskFromSelection={(text, visibility?: VisibilityMode) => {
          if (!activeDoc) return;
          const targetVis: VisibilityMode = visibility ?? 'shared';
          void useTasksStore
            .getState()
            .addTask({
              title: text.slice(0, 180),
              notes: text.length > 180 ? text : undefined,
              dueDate: getLocalTodayKey(),
              visibility: targetVis,
              sourceDocId: activeDoc.id,
              sourceDocName: activeDoc.fileName,
            })
            .then(() => {
              setTaskToast(`Đã giao việc cho ${getProfileName(targetVis)}`);
              window.setTimeout(() => setTaskToast(null), 4000);
            });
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
        hasLibraryFiles={libraryTotalFiles > 0}
        rawPreview={activeRawPreview}
        isSplitViewOpen={isSplitViewOpen}
        onToggleSplitView={toggleSplitView}
        isReOcrRunning={isReOcrRunning}
        onReOcrWithVision={() => void handleReOcrActiveDoc()}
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
          openDocs={openDocs}
          provider={aiProvider}
          groundingMode={aiGroundingMode}
          multiDocScope={aiMultiDocScope}
          activeColor={activeColor}
          pendingSelection={aiPendingSelection}
          messagesByDoc={messagesByDoc}
          onClearPendingSelection={() => setAiPendingSelection(null)}
          onProviderChange={setAiProvider}
          onGroundingModeChange={setAiGroundingMode}
          onMultiDocScopeChange={setAiMultiDocScope}
          onAppendMessage={appendChatMessage}
          onUpdateMessage={updateChatMessage}
          onClearMessages={clearChatMessages}
          onApplyAiFrames={applyAiFrames}
          onJumpToBlock={handleJumpToBlock}
          onClose={() => setAiDrawerOpen(false)}
        />
      )}

      {taskToast && (
        <div className="reader-toast" role="status">
          <span>{taskToast}</span>
          <Link to="/tasks" onClick={() => setTaskToast(null)}>
            Xem việc →
          </Link>
        </div>
      )}
    </div>
  );
}
