import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  GripVertical,
  Plus,
  Search,
  Timer,
  Trash2,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { TaskPriority } from '../../shared/db/hubDb.ts';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { AnimatedCheck } from '../../shared/components/AnimatedCheck.tsx';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../../shared/store/usePomodoroStore.ts';
import { triggerHaptic } from '../../shared/utils/ambientAudio.ts';
import { useReaderStore } from '../../store/useReaderStore.ts';
import { getLocalTodayKey, useTasksStore } from './useTasksStore.ts';

type TaskTab = 'today' | 'upcoming' | 'inbox' | 'done';

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Thấp',
  medium: 'TB',
  high: 'Cao',
  urgent: 'Gấp',
};

export function TasksPage() {
  const navigate = useNavigate();
  const tasks = useTasksStore((s) => s.tasks);
  const addTask = useTasksStore((s) => s.addTask);
  const updateTask = useTasksStore((s) => s.updateTask);
  const toggleTaskDone = useTasksStore((s) => s.toggleTaskDone);
  const toggleTaskVisibility = useTasksStore((s) => s.toggleTaskVisibility);
  const reorderTasks = useTasksStore((s) => s.reorderTasks);
  const deferTaskToTomorrow = useTasksStore((s) => s.deferTaskToTomorrow);
  const deleteTask = useTasksStore((s) => s.deleteTask);
  const addSubtask = useTasksStore((s) => s.addSubtask);
  const toggleSubtask = useTasksStore((s) => s.toggleSubtask);
  const deleteSubtask = useTasksStore((s) => s.deleteSubtask);

  const activeProfile = useAppStore((s) => s.activeProfile);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const startForTask = usePomodoroStore((s) => s.startForTask);
  const setPomoOpen = usePomodoroStore((s) => s.setOpen);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);

  const [tab, setTab] = useState<TaskTab>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState<Record<string, string>>({});
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);
  const [swipeState, setSwipeState] = useState<{
    id: string;
    startX: number;
    startY: number;
    dx: number;
    locked: 'x' | 'y' | null;
  } | null>(null);
  const swipeRef = useRef<typeof swipeState>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [swipeToast, setSwipeToast] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const today = getLocalTodayKey();

  const counts = useMemo(() => {
    let todayCount = 0;
    let upcomingCount = 0;
    let inboxCount = 0;
    let doneCount = 0;

    for (const t of tasks) {
      if (t.visibility !== activeProfile) continue;
      if (t.status === 'done') {
        doneCount += 1;
      } else if (!t.dueDate) {
        inboxCount += 1;
      } else if (t.dueDate <= today) {
        todayCount += 1;
      } else {
        upcomingCount += 1;
      }
    }
    return { todayCount, upcomingCount, inboxCount, doneCount };
  }, [tasks, today, activeProfile]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.visibility !== activeProfile) return false;
      if (tab === 'done' && t.status !== 'done') return false;
      if (tab === 'today' && (t.status === 'done' || !t.dueDate || t.dueDate > today))
        return false;
      if (tab === 'upcoming' && (t.status === 'done' || !t.dueDate || t.dueDate <= today))
        return false;
      if (tab === 'inbox' && (t.status === 'done' || Boolean(t.dueDate)))
        return false;

      if (q) {
        const hay = `${t.title} ${t.notes ?? ''} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, tab, activeProfile, searchQuery, today]);

  const handleInlineAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    setQuickTitle('');
    await addTask({
      title: clean,
      dueDate: tab === 'today' ? today : undefined,
      visibility: activeProfile,
    });
  };

  const handleTouchStart = (task: (typeof tasks)[number], e: React.TouchEvent) => {
    if (task.status === 'done') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, button, a')) return;
    const touch = e.touches[0];
    if (!touch) return;
    const state = {
      id: task.id,
      startX: touch.clientX,
      startY: touch.clientY,
      dx: 0,
      locked: null as 'x' | 'y' | null,
    };
    swipeRef.current = state;
    setSwipeState(state);
  };

  const handleTouchMove = (id: string, e: React.TouchEvent) => {
    const prev = swipeRef.current;
    if (!prev || prev.id !== id) return;
    const touch = e.touches[0];
    if (!touch) return;
    const rawDx = touch.clientX - prev.startX;
    const rawDy = touch.clientY - prev.startY;
    let locked = prev.locked;
    if (!locked && (Math.abs(rawDx) > 8 || Math.abs(rawDy) > 8)) {
      locked = Math.abs(rawDx) > Math.abs(rawDy) * 1.3 ? 'x' : 'y';
    }
    const next =
      locked !== 'x'
        ? { ...prev, locked, dx: 0 }
        : { ...prev, locked: 'x' as const, dx: Math.max(-110, Math.min(110, rawDx)) };
    swipeRef.current = next;
    setSwipeState(next);
  };

  const handleTouchEnd = (taskId: string) => {
    const current = swipeRef.current;
    swipeRef.current = null;
    setSwipeState(null);
    if (!current || current.id !== taskId || current.locked !== 'x') return;
    if (current.dx >= 72) {
      triggerHaptic(18);
      void toggleTaskDone(taskId);
    } else if (current.dx <= -72) {
      triggerHaptic(18);
      void deferTaskToTomorrow(taskId).then((nextDate) => {
        if (!nextDate) return;
        setSwipeToast('Đã dời sang ngày mai');
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          toastTimerRef.current = null;
          setSwipeToast(null);
        }, 2000);
      });
    }
  };

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <h1>Công việc</h1>

          <div className="tasks-header-actions">
            <button
              type="button"
              className="hub-btn"
              onClick={() => setPomoOpen(true)}
            >
              <Timer size={15} /> Pomodoro
            </button>
            <button
              type="button"
              className="hub-btn is-primary"
              onClick={() => setQuickCaptureOpen(true)}
            >
              <Plus size={15} /> Thêm việc
            </button>
          </div>
        </header>

        <div className="tasks-tabs" role="tablist">
          {(
            [
              ['today', 'Hôm nay', counts.todayCount],
              ['upcoming', 'Sắp tới', counts.upcomingCount],
              ['inbox', 'Inbox', counts.inboxCount],
              ['done', 'Đã xong', counts.doneCount],
            ] as Array<[TaskTab, string, number]>
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`tasks-tab-btn ${tab === id ? 'is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {tab === id && (
                <motion.span
                  layoutId="tasks-tab-pill"
                  className="sliding-pill"
                  transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                />
              )}
              <span>{label}</span>
              <span className="tasks-tab-count">{count}</span>
            </button>
          ))}
        </div>

        <div className="tasks-toolbar">
          <div className="tasks-vis-filter" role="group" aria-label="Chọn người dùng">
            {(
              [
                ['shared', 'Sophie'],
                ['private', 'Lawrence'],
              ] as Array<[VisibilityMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={activeProfile === id ? 'is-active' : ''}
                onClick={() => setActiveProfile(id)}
              >
                {activeProfile === id && (
                  <motion.span
                    layoutId="tasks-vis-pill"
                    className="sliding-pill"
                    transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  />
                )}
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="tasks-search">
            <Search size={14} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm việc..."
            />
          </div>
        </div>

        {tab !== 'done' && (
          <form
            className="tasks-inline-add"
            onSubmit={(e) => void handleInlineAdd(e)}
          >
            <Plus size={16} />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                tab === 'today'
                  ? 'Thêm việc cho hôm nay rồi bấm Enter...'
                  : 'Thêm nhanh vào Inbox rồi bấm Enter...'
              }
            />
            <button type="submit" className="hub-btn is-primary">
              Thêm
            </button>
          </form>
        )}

        <div className="tasks-list">
          {filteredTasks.length === 0 ? (
            <div className="hub-card">
              <p className="settings-note" style={{ margin: 0 }}>
                Chưa có công việc nào trong mục này. Bấm <strong>Thêm việc</strong> hoặc nhập trực tiếp ở trên.
              </p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isExpanded = expandedId === task.id;
              const isOverdue =
                task.status !== 'done' && Boolean(task.dueDate && task.dueDate < today);
              const doneSubs = task.subtasks.filter((s) => s.done).length;
              const isOpenTask = task.status !== 'done';
              const activeSwipe = swipeState?.id === task.id ? swipeState.dx : 0;

              return (
                <div key={task.id} className="task-swipe-shell">
                  {activeSwipe > 50 && (
                    <span className="task-swipe-hint is-left" aria-hidden="true">
                      Hoàn thành
                    </span>
                  )}
                  {activeSwipe < -50 && (
                    <span className="task-swipe-hint is-right" aria-hidden="true">
                      Dời ngày mai
                    </span>
                  )}
                  <article
                    draggable={isOpenTask && !isExpanded}
                    onDragStart={(e) => {
                      if (!isOpenTask || isExpanded) return;
                      setDraggedTaskId(task.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', task.id);
                    }}
                    onDragOver={(e) => {
                      if (!isOpenTask || !draggedTaskId || draggedTaskId === task.id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      setDragOverTaskId(task.id);
                    }}
                    onDragLeave={(e) => {
                      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                      if (dragOverTaskId === task.id) setDragOverTaskId(null);
                    }}
                    onDrop={(e) => {
                      if (!isOpenTask) return;
                      e.preventDefault();
                      const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
                      setDragOverTaskId(null);
                      setDraggedTaskId(null);
                      if (sourceId && sourceId !== task.id) {
                        triggerHaptic(12);
                        void reorderTasks(sourceId, task.id);
                      }
                    }}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverTaskId(null);
                    }}
                    onTouchStart={(e) => handleTouchStart(task, e)}
                    onTouchMove={(e) => handleTouchMove(task.id, e)}
                    onTouchEnd={() => handleTouchEnd(task.id)}
                    onTouchCancel={() => {
                      swipeRef.current = null;
                      setSwipeState(null);
                    }}
                    className={`task-card ${task.status === 'done' ? 'is-done' : ''} ${
                      dragOverTaskId === task.id ? 'is-drag-over' : ''
                    } ${draggedTaskId === task.id ? 'is-dragging' : ''}`}
                    style={
                      activeSwipe !== 0
                        ? { transform: `translate3d(${activeSwipe}px, 0, 0)` }
                        : undefined
                    }
                  >
                  <div className="task-row">
                    {isOpenTask && (
                      <span
                        className="task-drag-handle"
                        title="Kéo để sắp xếp thứ tự"
                        aria-hidden="true"
                      >
                        <GripVertical size={14} />
                      </span>
                    )}
                    <button
                      type="button"
                      className={`task-check-btn ${
                        task.status === 'done' ? 'is-checked' : ''
                      }`}
                      onClick={() => void toggleTaskDone(task.id)}
                      aria-label={
                        task.status === 'done' ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'
                      }
                    >
                      <AnimatedCheck checked={task.status === 'done'} />
                    </button>

                    <div className="task-main">
                      <span
                        className="task-title"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : task.id)
                        }
                      >
                        {task.title}
                      </span>

                      <div className="task-meta-chips">
                        {task.dueDate && (
                          <span
                            className={`task-chip ${isOverdue ? 'is-overdue' : ''}`}
                          >
                            <Calendar size={11} />
                            {task.dueDate === today ? 'Hôm nay' : task.dueDate}
                          </span>
                        )}

                        {task.priority !== 'medium' && (
                          <span
                            className={`task-chip is-prio-${task.priority}`}
                          >
                            {PRIORITY_LABELS[task.priority]}
                          </span>
                        )}

                        <button
                          type="button"
                          className={`vis-toggle-pill ${
                            task.visibility === 'shared'
                              ? 'is-shared'
                              : 'is-private'
                          }`}
                          onClick={() => void toggleTaskVisibility(task.id)}
                          title="Bấm để chuyển giữa Sophie và Lawrence"
                        >
                          <User size={11} />{' '}
                          {task.visibility === 'shared' ? 'Sophie' : 'Lawrence'}
                        </button>

                        {task.subtasks.length > 0 && (
                          <span className="task-chip">
                            {doneSubs}/{task.subtasks.length} bước
                          </span>
                        )}

                        {task.sourceDocId && (
                          <button
                            type="button"
                            className="task-chip is-doc"
                            onClick={() => {
                              setActiveDocId(task.sourceDocId!);
                              navigate('/reader');
                            }}
                            title={`Mở tài liệu: ${task.sourceDocName ?? ''}`}
                          >
                            <BookOpen size={11} />
                            {task.sourceDocName
                              ? task.sourceDocName.slice(0, 22)
                              : 'DocLens'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="task-row-actions">
                      {task.status !== 'done' && (
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => startForTask(task.id, task.title)}
                          title="Tập trung Pomodoro 25 phút cho việc này"
                        >
                          <Timer size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn-sm"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : task.id)
                        }
                        title="Chi tiết"
                      >
                        {isExpanded ? (
                          <ChevronDown size={15} />
                        ) : (
                          <ChevronRight size={15} />
                        )}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      className="task-details"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                    >
                      <div className="task-details-grid">
                        <label>
                          <span>Hạn hoàn thành</span>
                          <input
                            type="date"
                            value={task.dueDate ?? ''}
                            onChange={(e) =>
                              void updateTask(task.id, {
                                dueDate: e.target.value || undefined,
                              })
                            }
                          />
                        </label>
                        <label>
                          <span>Độ ưu tiên</span>
                          <select
                            value={task.priority}
                            onChange={(e) =>
                              void updateTask(task.id, {
                                priority: e.target.value as TaskPriority,
                              })
                            }
                          >
                            <option value="low">Thấp</option>
                            <option value="medium">Trung bình</option>
                            <option value="high">Cao</option>
                            <option value="urgent">Gấp</option>
                          </select>
                        </label>
                        <label>
                          <span>Của ai</span>
                          <select
                            value={task.visibility}
                            onChange={(e) =>
                              void updateTask(task.id, {
                                visibility:
                                  e.target.value === 'private'
                                    ? 'private'
                                    : 'shared',
                              })
                            }
                          >
                            <option value="shared">Sophie</option>
                            <option value="private">Lawrence</option>
                          </select>
                        </label>
                      </div>

                      <textarea
                        className="task-notes-area"
                        rows={2}
                        value={task.notes ?? ''}
                        onChange={(e) =>
                          void updateTask(task.id, { notes: e.target.value })
                        }
                        placeholder="Ghi chú chi tiết..."
                      />

                      <div className="subtask-section">
                        {task.subtasks.map((sub) => (
                          <div key={sub.id} className="subtask-row">
                            <button
                              type="button"
                              className="icon-btn-sm"
                              onClick={() => void toggleSubtask(task.id, sub.id)}
                            >
                              {sub.done ? (
                                <CheckCircle2 size={15} />
                              ) : (
                                <Circle size={15} />
                              )}
                            </button>
                            <span className={sub.done ? 'is-done' : ''}>
                              {sub.title}
                            </span>
                            <button
                              type="button"
                              className="icon-btn-sm"
                              onClick={() => void deleteSubtask(task.id, sub.id)}
                              title="Xóa bước nhỏ"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                        <form
                          className="subtask-add-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const val = (subtaskDraft[task.id] ?? '').trim();
                            if (!val) return;
                            void addSubtask(task.id, val);
                            setSubtaskDraft((prev) => ({
                              ...prev,
                              [task.id]: '',
                            }));
                          }}
                        >
                          <input
                            type="text"
                            value={subtaskDraft[task.id] ?? ''}
                            onChange={(e) =>
                              setSubtaskDraft((prev) => ({
                                ...prev,
                                [task.id]: e.target.value,
                              }))
                            }
                            placeholder="+ Thêm bước nhỏ (subtask)..."
                          />
                          <button type="submit" className="hub-btn">
                            Thêm
                          </button>
                        </form>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="hub-btn is-danger"
                          onClick={() => void deleteTask(task.id)}
                        >
                          <Trash2 size={14} /> Xóa việc này
                        </button>
                      </div>
                    </motion.div>
                  )}
                  </AnimatePresence>
                </article>
                </div>
              );
            })
          )}
        </div>

        {swipeToast && (
          <div className="reader-toast" role="status">
            <span>{swipeToast}</span>
          </div>
        )}
      </div>
    </div>
  );
}
