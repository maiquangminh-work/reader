import { Download, Square, Trash2, Type, X } from 'lucide-react';
import { MARK_COLORS } from '../constants/highlightCategories.ts';
import type {
  BlockFrameMark,
  InlineTextMark,
  ParsedDocument,
} from '../types/document.ts';

interface SavedMarksDrawerProps {
  activeDoc: ParsedDocument | null;
  frameMarks: BlockFrameMark[];
  inlineMarks: InlineTextMark[];
  onClose: () => void;
  onJumpToBlock: (blockId: string) => void;
  onUpdateFrameNote: (id: string, note: string) => void;
  onRemoveFrameMark: (id: string) => void;
  onRemoveInlineMark: (id: string) => void;
  onClearAll: () => void;
}

export function SavedMarksDrawer({
  activeDoc,
  frameMarks,
  inlineMarks,
  onClose,
  onJumpToBlock,
  onUpdateFrameNote,
  onRemoveFrameMark,
  onRemoveInlineMark,
  onClearAll,
}: SavedMarksDrawerProps) {
  if (!activeDoc) return null;

  const docFrames = frameMarks.filter((f) => f.docId === activeDoc.id);
  const docInlines = inlineMarks.filter((m) => m.docId === activeDoc.id);
  const totalCount = docFrames.length + docInlines.length;

  const getBlockPreview = (blockId: string): string => {
    const blk = activeDoc.blocks.find((b) => b.id === blockId);
    if (!blk) return '';
    if (blk.text.trim()) return blk.text.trim();
    if (blk.rows && blk.rows.length > 0) {
      return blk.rows
        .slice(0, 2)
        .map((r) => r.filter(Boolean).join(' — '))
        .join(' | ');
    }
    return '';
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# TỔNG HỢP ĐIỂM ĐÃ ĐÁNH DẤU`,
      `Tài liệu: **${activeDoc.fileName}**`,
      '',
    ];

    if (docFrames.length > 0) {
      lines.push(`## Khung đoạn quan trọng (${docFrames.length})`);
      lines.push('');
      for (const f of docFrames) {
        const preview = getBlockPreview(f.blockId);
        lines.push(`> ${preview}`);
        if (f.note) {
          lines.push(`- Ghi chú: *${f.note}*`);
        }
        lines.push('');
      }
    }

    if (docInlines.length > 0) {
      lines.push(`## Từ / Cụm từ bôi đậm & tô màu (${docInlines.length})`);
      lines.push('');
      for (const m of docInlines) {
        lines.push(`- **${m.text}**`);
      }
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Danh-dau-${activeDoc.fileName.replace(/\.[^.]+$/, '')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="saved-drawer">
      <div className="drawer-header">
        <strong>Đã đánh dấu ({totalCount})</strong>
        <div className="drawer-header-actions">
          {totalCount > 0 && (
            <>
              <button
                type="button"
                className="btn-subtle"
                onClick={handleExportMarkdown}
                title="Tải xuống file tóm tắt các đoạn đã đánh dấu"
              >
                <Download size={14} /> Xuất file
              </button>
              <button
                type="button"
                className="btn-subtle danger-text"
                onClick={onClearAll}
                title="Xóa toàn bộ đánh dấu của tài liệu này"
              >
                Xóa hết
              </button>
            </>
          )}
          <button type="button" className="icon-btn" onClick={onClose} title="Đóng ngăn">
            <X size={17} />
          </button>
        </div>
      </div>

      <div className="drawer-body">
        {totalCount === 0 ? (
          <div className="drawer-empty">
            <p>Chưa có đánh dấu nào trong tài liệu này.</p>
            <ul>
              <li>
                <strong>Đóng khung cả đoạn:</strong> Di chuột vào đoạn văn và bấm nút{' '}
                <code>Đóng khung</code> (hoặc bật chế độ <em>Đóng khung đoạn</em> trên thanh công cụ rồi bấm trực tiếp vào đoạn).
              </li>
              <li>
                <strong>Bôi đậm / Tô màu từ:</strong> Quét chuột chọn từ hoặc câu bất kỳ để hiện thanh <code>B Đậm</code> và bảng màu.
              </li>
            </ul>
          </div>
        ) : (
          <>
            {docFrames.length > 0 && (
              <div className="drawer-group">
                <div className="drawer-group-title">
                  <Square size={13} /> Khung đoạn đã đánh dấu ({docFrames.length})
                </div>
                {docFrames.map((frm) => {
                  const colorMeta = MARK_COLORS[frm.color];
                  const preview = getBlockPreview(frm.blockId);
                  return (
                    <div
                      key={frm.id}
                      className="saved-card"
                      style={{
                        borderLeftColor: colorMeta.frameBorder,
                        backgroundColor: colorMeta.frameBg,
                      }}
                    >
                      <p
                        className="saved-card-text"
                        onClick={() => onJumpToBlock(frm.blockId)}
                      >
                        {preview.slice(0, 200)}
                        {preview.length > 200 ? '...' : ''}
                      </p>
                      <div className="saved-card-footer">
                        <input
                          type="text"
                          value={frm.note ?? ''}
                          onChange={(e) => onUpdateFrameNote(frm.id, e.target.value)}
                          placeholder="Thêm ghi chú ngắn..."
                        />
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => onRemoveFrameMark(frm.id)}
                          title="Bỏ khung này"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {docInlines.length > 0 && (
              <div className="drawer-group">
                <div className="drawer-group-title">
                  <Type size={13} /> Từ & Cụm từ bôi đậm / tô màu ({docInlines.length})
                </div>
                <div className="saved-inline-list">
                  {docInlines.map((m) => {
                    const colorMeta = MARK_COLORS[m.color];
                    const isBold = m.style === 'bold' || m.style === 'bold-highlight';
                    const hasBg = m.style === 'highlight' || m.style === 'bold-highlight';

                    return (
                      <div key={m.id} className="saved-inline-item">
                        <button
                          type="button"
                          className="saved-inline-jump"
                          onClick={() => onJumpToBlock(m.blockId)}
                        >
                          <span
                            style={{
                              fontWeight: isBold ? 700 : 500,
                              backgroundColor: hasBg ? colorMeta.inlineBg : 'transparent',
                              textDecoration: !hasBg ? 'underline' : 'none',
                              padding: hasBg ? '1px 5px' : '0',
                              borderRadius: '3px',
                            }}
                          >
                            {m.text}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => onRemoveInlineMark(m.id)}
                          title="Xóa đánh dấu từ này"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
