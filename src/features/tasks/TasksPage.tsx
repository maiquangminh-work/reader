import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Lock,
  Plus,
  Search,
  Timer,
  Trash2,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { TaskPriority } from '../../shared/db/hubDb.ts';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../../shared/store/usePomodoroStore.ts';
import { useReaderStore } from '../../store/useReaderStore.ts';
import { getLocalTodayKey, useTasksStore } from './useTasksStore.ts';

type TaskTab = 'today' | 'upcoming' | 'inbox' | 'done';
type VisFilter = 'all' | VisibilityMode;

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
  const deleteTask = useTasksStore((s) => s.deleteTask);
  const addSubtask = useTasksStore((s) => s.addSubtask);
  const toggleSubtask = useTasksStore((s) => s.toggleSubtask);
  const deleteSubtask = useTasksStore((s) => s.deleteSubtask);

  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const startForTask = usePomodoroStore((s) => s.startForTask);
  const setPomoOpen = usePomodoroStore((s) => s.setOpen);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);

  const [tab, setTab] = useState<TaskTab>('today');
  const [visFilter, setVisFilter] = useState<VisFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState<Record<string, string>>({});

  const today = getLocalTodayKey();

  const counts = useMemo(() => {
    let todayCount = 0;
    let upcomingCount = 0;
    let inboxCount = 0;
    let doneCount = 0;

    for (const t of tasks) {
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
  }, [tasks, today]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (tab === 'done' && t.status !== 'done') return false;
      if (tab === 'today' && (t.status === 'done' || !t.dueDate || t.dueDate > today))
        return false;
      if (tab === 'upcoming' && (t.status === 'done' || !t.dueDate || t.dueDate <= today))
        return false;
      if (tab === 'inbox' && (t.status === 'done' || Boolean(t.dueDate)))
        return false;

      if (visFilter !== 'all' && t.visibility !== visFilter) return false;

      if (q) {
        const hay = `${t.title} ${t.notes ?? ''} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, tab, visFilter, searchQuery, today]);

  const handleInlineAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    setQuickTitle('');
    await addTask({
      title: clean,
      dueDate: tab === 'today' ? today : undefined,
      visibility: visFilter === 'private' ? 'private' : undefined,
    });
  };

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <div>
            <h1>Công việc &amp; Mục tiêu</h1>
            <p className="home-date">
              Quản lý việc hằng ngày riêng tư &amp; dùng chung cho 2 người, kèm Pomodoro tập trung.
            </p>
          </div>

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
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                />
              )}
              <span>{label}</span>
              <span className="tasks-tab-count">{count}</span>
            </button>
          ))}
        </div>

        <div className="tasks-toolbar">
          <div className="tasks-vis-filter" role="group" aria-label="Lọc quyền xem">
            {(
              [
                ['all', 'Tất cả'],
                ['shared', 'Dùng chung'],
                ['private', 'Riêng tư'],
              ] as Array<[VisFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={visFilter === id ? 'is-active' : ''}
                onClick={() => setVisFilter(id)}
              >
                {visFilter === id && (
                  <motion.span
                    layoutId="tasks-vis-pill"
                    className="sliding-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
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

              return (
                <article
                  key={task.id}
                  className={`task-card ${task.status === 'done' ? 'is-done' : ''}`}
                >
                  <div className="task-row">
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
                      {task.status === 'done' ? (
                        <CheckCircle2 size={20} />
                      ) : (
                        <Circle size={20} />
                      )}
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
                          title="Bấm để đổi Dùng chung / Riêng tư"
                        >
                          {task.visibility === 'shared' ? (
                            <>
                              <Users size={11} /> Chung
                            </>
                          ) : (
                            <>
                              <Lock size={11} /> Riêng
                            </>
                          )}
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
                          <span>Phạm vi xem</span>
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
                            <option value="shared">Dùng chung (2 người)</option>
                            <option value="private">Riêng tư</option>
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
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
