import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  PanelLeftClose,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import type { FolderTreeNode, ParsedDocument } from '../types/document.ts';

interface LibrarySidebarProps {
  corpusDirInput: string;
  onCorpusDirChange: (val: string) => void;
  onReloadCorpus: () => void;
  tree: FolderTreeNode | null;
  totalFiles: number;
  isLoadingTree: boolean;
  treeError: string | null;
  activeDoc: ParsedDocument | null;
  onSelectLocalFile: (filePath: string) => void;
  onUploadFiles: (files: File[]) => void;
  onJumpToBlock: (blockId: string) => void;
  onCollapseSidebar: () => void;
}

function getExtLabel(ext?: string) {
  const clean = (ext ?? '').replace('.', '').toUpperCase();
  if (clean === 'XLS' || clean === 'XLSX' || clean === 'CSV') {
    return { label: clean, cls: 'ext-tag is-xls' };
  }
  if (clean === 'DOC' || clean === 'DOCX') {
    return { label: clean, cls: 'ext-tag is-doc' };
  }
  if (clean === 'PDF') {
    return { label: 'PDF', cls: 'ext-tag is-pdf' };
  }
  return { label: clean || 'TXT', cls: 'ext-tag' };
}

function filterTreeNode(node: FolderTreeNode, query: string): FolderTreeNode | null {
  const q = query.trim().toLowerCase();
  if (!q) return node;

  if (!node.isDirectory) {
    return node.name.toLowerCase().includes(q) ? node : null;
  }

  const matchedChildren: FolderTreeNode[] = [];
  for (const child of node.children ?? []) {
    const filtered = filterTreeNode(child, q);
    if (filtered) matchedChildren.push(filtered);
  }

  if (matchedChildren.length > 0 || node.name.toLowerCase().includes(q)) {
    return {
      ...node,
      children: matchedChildren.length > 0 ? matchedChildren : node.children,
    };
  }

  return null;
}

function TreeBranch({
  node,
  depth,
  activeFilePath,
  forceExpand,
  onSelectFile,
}: {
  node: FolderTreeNode;
  depth: number;
  activeFilePath?: string;
  forceExpand: boolean;
  onSelectFile: (filePath: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 1);
  const isOpen = forceExpand || expanded;

  if (node.isDirectory) {
    return (
      <div className="tree-branch">
        <button
          type="button"
          className="tree-folder-row"
          style={{ paddingLeft: `${depth * 12 + 10}px` }}
          onClick={() => setExpanded((prev) => !prev)}
          title={node.name}
        >
          <span className="tree-icon">
            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          <span className="tree-icon folder-tint">
            {isOpen ? <FolderOpen size={14} /> : <Folder size={14} />}
          </span>
          <span className="tree-label">{node.name}</span>
          {typeof node.fileCount === 'number' && (
            <span className="tree-badge">{node.fileCount}</span>
          )}
        </button>

        {isOpen && node.children && (
          <div>
            {node.children.map((child) => (
              <TreeBranch
                key={child.path}
                node={child}
                depth={depth + 1}
                activeFilePath={activeFilePath}
                forceExpand={forceExpand}
                onSelectFile={onSelectFile}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const ext = getExtLabel(node.extension);
  const isSelected = activeFilePath === node.path;

  return (
    <button
      type="button"
      className={`tree-file-row ${isSelected ? 'is-selected' : ''}`}
      style={{ paddingLeft: `${depth * 12 + 24}px` }}
      onClick={() => onSelectFile(node.path)}
      title={node.name}
    >
      <span className={ext.cls}>{ext.label}</span>
      <span className="tree-file-title">{node.name}</span>
    </button>
  );
}

export function LibrarySidebar({
  corpusDirInput,
  onCorpusDirChange,
  onReloadCorpus,
  tree,
  totalFiles,
  isLoadingTree,
  treeError,
  activeDoc,
  onSelectLocalFile,
  onUploadFiles,
  onJumpToBlock,
  onCollapseSidebar,
}: LibrarySidebarProps) {
  const [tab, setTab] = useState<'files' | 'outline'>('files');
  const [query, setQuery] = useState('');
  const [editingFolder, setEditingFolder] = useState(false);

  const filteredTree = tree ? filterTreeNode(tree, query) : null;

  return (
    <aside className="minimal-sidebar">
      <div className="sidebar-top">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            D
          </span>
          <span className="app-name">DocLens</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onCollapseSidebar}
          title="Thu gọn danh mục để đọc rộng hơn"
        >
          <PanelLeftClose size={17} />
        </button>
      </div>

      <div className="sidebar-import-box">
        <label className="upload-btn">
          <Upload size={15} />
          <span>Mở file từ máy</span>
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
      </div>

      <div className="nav-switch">
        <button
          type="button"
          className={tab === 'files' ? 'is-active' : ''}
          onClick={() => setTab('files')}
        >
          Tài liệu ({totalFiles})
        </button>
        <button
          type="button"
          className={tab === 'outline' ? 'is-active' : ''}
          onClick={() => setTab('outline')}
        >
          Mục lục ({activeDoc?.outline.length ?? 0})
        </button>
      </div>

      {tab === 'files' ? (
        <div className="sidebar-content">
          <div className="sidebar-filter-area">
            <div className="search-input-wrap">
              <Search size={14} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm nhanh tên file..."
              />
            </div>

            <div className="folder-meta-row">
              <button
                type="button"
                className="link-subtle"
                onClick={() => setEditingFolder((v) => !v)}
              >
                {editingFolder ? 'Đóng' : 'Đổi thư mục nguồn'}
              </button>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={onReloadCorpus}
                title="Làm mới thư mục"
              >
                <RefreshCw size={12} className={isLoadingTree ? 'spin' : ''} />
              </button>
            </div>

            {editingFolder && (
              <form
                className="folder-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  onReloadCorpus();
                  setEditingFolder(false);
                }}
              >
                <input
                  type="text"
                  value={corpusDirInput}
                  onChange={(e) => onCorpusDirChange(e.target.value)}
                  placeholder="Đường dẫn thư mục..."
                />
                <button type="submit">Mở</button>
              </form>
            )}
          </div>

          <div className="sidebar-scroll">
            {isLoadingTree && <p className="muted-note">Đang tải danh sách...</p>}
            {treeError && <p className="error-note">{treeError}</p>}
            {!isLoadingTree && !treeError && !tree && (
              <p className="muted-note">
                Chưa mở thư mục nào. Bấm <strong>Mở file từ máy</strong> hoặc kéo thả tài liệu trực tiếp vào trang đọc.
              </p>
            )}
            {!isLoadingTree && !treeError && filteredTree && (
              <div>
                {(filteredTree.children ?? []).map((child) => (
                  <TreeBranch
                    key={child.path}
                    node={child}
                    depth={0}
                    activeFilePath={activeDoc?.filePath}
                    forceExpand={query.trim().length > 0}
                    onSelectFile={onSelectLocalFile}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="sidebar-content">
          <div className="sidebar-scroll">
            {!activeDoc ? (
              <p className="muted-note">Chọn một file để xem mục lục.</p>
            ) : activeDoc.outline.length === 0 ? (
              <p className="muted-note">Tài liệu này không có mục lớn.</p>
            ) : (
              <div className="clean-outline">
                {activeDoc.outline.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    className={`clean-outline-btn lvl-${sec.level}`}
                    onClick={() => onJumpToBlock(sec.blockId)}
                  >
                    {sec.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
