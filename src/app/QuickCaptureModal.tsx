import { useEffect, useRef, useState } from 'react';
import { addDays, format } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Plus, Users, X } from 'lucide-react';
import { useAppStore } from '../shared/store/useAppStore.ts';
import type { VisibilityMode } from '../shared/config/appConfig.ts';
import type { TaskPriority } from '../shared/db/hubDb.ts';
import {
  getLocalTodayKey,
  useTasksStore,
} from '../features/tasks/useTasksStore.ts';

export function QuickCaptureModal() {
  const isOpen = useAppStore((s) => s.isQuickCaptureOpen);
  const setOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const defaultVisibility = useAppStore((s) => s.defaultVisibility);
  const addTask = useTasksStore((s) => s.addTask);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState<string>(getLocalTodayKey());
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [visibility, setVisibility] = useState<VisibilityMode>(defaultVisibility);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setOpen(!isOpen);
      } else if (e.key === 'Escape' && isOpen) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setNotes('');
      setDueDate(getLocalTodayKey());
      setPriority('medium');
      setVisibility(defaultVisibility);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen, defaultVisibility]);

  const today = getLocalTodayKey();
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    await addTask({
      title: clean,
      notes: notes.trim() || undefined,
      dueDate: dueDate || undefined,
      priority,
      visibility,
    });
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Thêm nhanh công việc"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            className="qc-modal"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="qc-header">
              <strong>
                <Plus size={16} /> Thêm việc nhanh
              </strong>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => setOpen(false)}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            <form className="qc-form" onSubmit={(e) => void handleSubmit(e)}>
              <input
                ref={inputRef}
                type="text"
                className="qc-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Bạn cần làm gì?"
                required
              />

              <textarea
                className="qc-notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú ngắn (tùy chọn)..."
                rows={2}
              />

              <div className="qc-date-chips">
                <button
                  type="button"
                  className={dueDate === today ? 'is-active' : ''}
                  onClick={() => setDueDate(today)}
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  className={dueDate === tomorrow ? 'is-active' : ''}
                  onClick={() => setDueDate(tomorrow)}
                >
                  Ngày mai
                </button>
                <button
                  type="button"
                  className={!dueDate ? 'is-active' : ''}
                  onClick={() => setDueDate('')}
                >
                  Inbox
                </button>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  aria-label="Chọn ngày hạn"
                />
              </div>

              <div className="qc-bottom-row">
                <div className="qc-controls-left">
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    aria-label="Độ ưu tiên"
                    className="qc-select"
                  >
                    <option value="low">Thấp</option>
                    <option value="medium">Trung bình</option>
                    <option value="high">Cao</option>
                    <option value="urgent">Gấp</option>
                  </select>

                  <button
                    type="button"
                    className={`vis-toggle-pill ${
                      visibility === 'shared' ? 'is-shared' : 'is-private'
                    }`}
                    onClick={() =>
                      setVisibility(visibility === 'shared' ? 'private' : 'shared')
                    }
                  >
                    {visibility === 'shared' ? (
                      <>
                        <Users size={12} /> Dùng chung
                      </>
                    ) : (
                      <>
                        <Lock size={12} /> Riêng tư
                      </>
                    )}
                  </button>
                </div>

                <div className="qc-actions">
                  <button
                    type="button"
                    className="hub-btn"
                    onClick={() => setOpen(false)}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="hub-btn is-primary">
                    Lưu việc
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
