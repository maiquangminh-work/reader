import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { format, getDay, subDays } from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Inbox,
  Mic,
  Pause,
  Play,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../../shared/store/usePomodoroStore.ts';
import { formatTimer } from '../../app/PomodoroBar.tsx';
import { useReaderStore } from '../../store/useReaderStore.ts';
import { getLocalTodayKey, useTasksStore } from '../tasks/useTasksStore.ts';
import { useCalendarStore } from '../calendar/useCalendarStore.ts';
import { useHabitsStore } from '../habits/useHabitsStore.ts';
import { useAiLabStore } from '../ailab/useAiLabStore.ts';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const CONTAINER_VARIANTS = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_OUT },
  },
};

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

const SAMPLE_HABITS = [
  'Uống đủ 2 lít nước',
  'Đọc sách 20 phút',
  'Vận động 30 phút',
] as const;

function getGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function getDocExtBadge(extension: string): string {
  const clean = extension.replace('.', '').toUpperCase();
  return clean.slice(0, 4) || 'DOC';
}

export function HomePage() {
  const navigate = useNavigate();
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const openVoice = useAppStore((s) => s.openVoice);

  const openDocs = useReaderStore((s) => s.openDocs);
  const activeDocId = useReaderStore((s) => s.activeDocId);
  const readProgressByDoc = useReaderStore((s) => s.readProgressByDoc);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);

  const tasks = useTasksStore((s) => s.tasks);
  const addTask = useTasksStore((s) => s.addTask);
  const toggleTaskDone = useTasksStore((s) => s.toggleTaskDone);

  const events = useCalendarStore((s) => s.events);
  const addEvent = useCalendarStore((s) => s.addEvent);

  const habits = useHabitsStore((s) => s.habits);
  const habitLogs = useHabitsStore((s) => s.habitLogs);
  const addHabit = useHabitsStore((s) => s.addHabit);
  const toggleHabitLog = useHabitsStore((s) => s.toggleHabitLog);
  const computeStreak = useHabitsStore((s) => s.computeStreak);

  const pomoSeconds = usePomodoroStore((s) => s.secondsLeft);
  const pomoRunning = usePomodoroStore((s) => s.isRunning);
  const pomoCompletedToday = usePomodoroStore((s) => s.completedToday);
  const pomoLastDateKey = usePomodoroStore((s) => s.lastDateKey);
  const togglePomo = usePomodoroStore((s) => s.toggleRunning);
  const setPomoOpen = usePomodoroStore((s) => s.setOpen);

  const models = useAiLabStore((s) => s.models);
  const activeModelId = useAiLabStore((s) => s.activeModelId);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  const now = new Date();
  const todayKey = getLocalTodayKey();
  const greeting = getGreeting(now.getHours());
  const dateLabel = format(now, "EEEE, dd 'tháng' MM", { locale: vi });
  const nowTimeStr = format(now, 'HH:mm');

  const todayOpenTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.status !== 'done' && Boolean(t.dueDate && t.dueDate <= todayKey)
      ),
    [tasks, todayKey]
  );

  const todayDoneTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.status === 'done' && Boolean(t.dueDate && t.dueDate <= todayKey)
      ),
    [tasks, todayKey]
  );

  const totalTodayTasks = todayOpenTasks.length + todayDoneTasks.length;
  const taskRatio =
    totalTodayTasks > 0 ? todayDoneTasks.length / totalTodayTasks : 0;

  const focusSessions =
    pomoLastDateKey === todayKey ? pomoCompletedToday : 0;
  const focusMinutes = focusSessions * 25;

  const todayEvents = useMemo(
    () => events.filter((e) => e.dateKey === todayKey),
    [events, todayKey]
  );
  const allDayEvents = todayEvents.filter((e) => e.allDay);
  const timedEvents = todayEvents
    .filter((e) => !e.allDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const nowInsertIdx = useMemo(() => {
    const idx = timedEvents.findIndex((e) => e.startTime > nowTimeStr);
    return idx === -1 ? timedEvents.length : idx;
  }, [timedEvents, nowTimeStr]);

  const last7Days = useMemo(() => {
    const base = new Date(`${todayKey}T12:00:00`);
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(base, 6 - i);
      const key = format(d, 'yyyy-MM-dd');
      return {
        key,
        label: DAY_LABELS[getDay(d)],
        isToday: key === todayKey,
      };
    });
  }, [todayKey]);

  const doneHabitsToday = habits.filter((h) =>
    habitLogs.some((l) => l.habitId === h.id && l.logDate === todayKey && l.completed)
  ).length;

  const bestStreak = useMemo(() => {
    if (habits.length === 0) return 0;
    return Math.max(0, ...habits.map((h) => computeStreak(h.id, todayKey)));
  }, [habits, habitLogs, computeStreak, todayKey]);

  const activeDoc =
    openDocs.find((d) => d.id === activeDocId) ?? openDocs[0] ?? null;
  const activeDocPct = activeDoc ? (readProgressByDoc[activeDoc.id] ?? 0) : 0;

  const activeModel =
    models.find((m) => m.id === activeModelId) ?? models[0] ?? null;

  const handleQuickAddToday = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTaskTitle.trim();
    if (!clean) return;
    setNewTaskTitle('');
    await addTask({ title: clean, dueDate: todayKey });
  };

  const handleAddFocusBlock = async () => {
    const h = now.getHours();
    const startH = Math.min(23, h + 1);
    const startTime = `${String(startH).padStart(2, '0')}:00`;
    const endTime =
      startH >= 23 ? '23:59' : `${String(startH + 1).padStart(2, '0')}:00`;
    await addEvent({
      title: 'Tập trung',
      dateKey: todayKey,
      startTime,
      endTime,
      allDay: false,
      color: 'rose',
    });
  };

  const handleCreateSampleHabits = async () => {
    for (const title of SAMPLE_HABITS) {
      await addHabit(title);
    }
  };

  const handleSaveNoteToInbox = async () => {
    const clean = quickNote.trim();
    if (!clean) return;
    setQuickNote('');
    await addTask({ title: clean, dueDate: undefined });
    setNoteSavedToast(true);
    window.setTimeout(() => setNoteSavedToast(false), 2000);
  };

  const handleAskAiWithNote = () => {
    const clean = quickNote.trim();
    if (!clean) return;
    setQuickNote('');
    openVoice({ prompt: clean });
  };

  return (
    <div className="hub-page">
      <motion.div
        className="home-page-inner"
        variants={CONTAINER_VARIANTS}
        initial="hidden"
        animate="show"
      >
        {/* Header */}
        <motion.header className="home-header" variants={ITEM_VARIANTS}>
          <div className="home-header-title">
            <h1>{greeting}</h1>
            <span className="home-header-date">{dateLabel}</span>
          </div>

          <div className="home-header-actions">
            <button
              type="button"
              className={`bento-pomo-pill ${pomoRunning ? 'is-running' : ''}`}
              onClick={togglePomo}
              title={pomoRunning ? 'Tạm dừng Pomodoro' : 'Bắt đầu Pomodoro 25 phút'}
            >
              {pomoRunning && <span className="bento-pomo-dot" aria-hidden="true" />}
              {pomoRunning ? <Pause size={13} /> : <Play size={13} />}
              <span>{formatTimer(pomoSeconds)}</span>
            </button>

            <button
              type="button"
              className="hub-btn is-primary home-header-cta"
              onClick={() => setQuickCaptureOpen(true)}
            >
              <Plus size={15} />
              <span>Việc mới</span>
            </button>
          </div>
        </motion.header>

        {/* Row 1: Focus Strip (4 compact tiles) */}
        <motion.section
          className="bento-strip"
          aria-label="Chỉ số nhanh hôm nay"
          variants={ITEM_VARIANTS}
        >
          <Link to="/tasks" className="bento-tile">
            <div className="bento-tile-label">
              <span>Việc hôm nay</span>
              <Target size={14} />
            </div>
            <div className="bento-tile-value">
              <strong>
                {todayDoneTasks.length}/{totalTodayTasks}
              </strong>
              <span className="bento-tile-meta">
                {Math.round(taskRatio * 100)}%
              </span>
            </div>
            <div className="bento-bar" aria-hidden="true">
              <motion.div
                className="bento-bar-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: taskRatio }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
              />
            </div>
          </Link>

          <button
            type="button"
            className="bento-tile"
            onClick={() => setPomoOpen(true)}
          >
            <div className="bento-tile-label">
              <span>Tập trung</span>
              <Clock size={14} />
            </div>
            <div className="bento-tile-value">
              <strong>{focusMinutes} phút</strong>
              <span className="bento-tile-meta">{focusSessions} phiên</span>
            </div>
          </button>

          <Link to="/habits" className="bento-tile">
            <div className="bento-tile-label">
              <span>Chuỗi thói quen</span>
              <Flame size={14} />
            </div>
            <div className="bento-tile-value">
              <strong>{bestStreak} ngày</strong>
              <span className="bento-tile-meta">
                {doneHabitsToday}/{habits.length} hôm nay
              </span>
            </div>
          </Link>

          <Link
            to="/reader"
            className="bento-tile"
            onClick={() => {
              if (activeDoc) setActiveDocId(activeDoc.id);
            }}
          >
            <div className="bento-tile-label">
              <span>Đang đọc</span>
              <BookOpen size={14} />
            </div>
            <div className="bento-tile-value">
              <strong className={activeDoc ? 'is-doc-title' : ''}>
                {activeDoc ? activeDoc.fileName : 'Chưa mở file'}
              </strong>
              <span className="bento-tile-meta">{activeDocPct}%</span>
            </div>
            <div className="bento-bar" aria-hidden="true">
              <motion.div
                className="bento-bar-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: activeDocPct / 100 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
              />
            </div>
          </Link>
        </motion.section>

        {/* Row 2: 65 / 35 Main Bento Grid */}
        <motion.section className="bento-row-main" variants={ITEM_VARIANTS}>
          <div className="bento-col">
            {/* Tasks Card */}
            <div className="bento-card">
              <div className="bento-card-header">
                <h2 className="bento-card-title">
                  Việc hôm nay
                  <span className="bento-card-count">{todayOpenTasks.length}</span>
                </h2>
                <Link to="/tasks" className="hub-link">
                  Tất cả
                </Link>
              </div>

              <form
                className="bento-quick-add"
                onSubmit={(e) => void handleQuickAddToday(e)}
              >
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Thêm việc nhanh cho hôm nay rồi nhấn Enter..."
                  aria-label="Thêm việc nhanh cho hôm nay"
                />
                <button
                  type="button"
                  className="bento-mic-inline"
                  onClick={() => openVoice({ autoListen: true })}
                  title="Nói để thêm việc"
                  aria-label="Nói để thêm việc"
                >
                  <Mic size={14} />
                </button>
              </form>

              {todayOpenTasks.length === 0 ? (
                <div className="bento-empty">
                  <p>Hôm nay đã gọn gàng. Bạn có thể thêm việc mới ở trên hoặc xem toàn bộ danh sách.</p>
                  <Link to="/tasks" className="bento-empty-btn">
                    Mở danh sách việc <ArrowRight size={13} />
                  </Link>
                </div>
              ) : (
                <ul className="bento-task-list">
                  <AnimatePresence initial={false}>
                    {todayOpenTasks.slice(0, 6).map((task) => (
                      <motion.li
                        key={task.id}
                        layout="position"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="bento-task-item"
                      >
                        <button
                          type="button"
                          className="bento-task-check"
                          onClick={() => void toggleTaskDone(task.id)}
                          aria-label={`Đánh dấu hoàn thành ${task.title}`}
                        >
                          <Circle size={16} />
                        </button>
                        <span className="bento-task-title">{task.title}</span>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}

              {todayDoneTasks.length > 0 && (
                <div className="bento-task-done-group">
                  <div className="bento-done-heading">
                    Đã xong · {todayDoneTasks.length}
                  </div>
                  <ul className="bento-task-list">
                    {todayDoneTasks.slice(0, 3).map((task) => (
                      <li key={task.id} className="bento-task-item is-done">
                        <button
                          type="button"
                          className="bento-task-check is-done"
                          onClick={() => void toggleTaskDone(task.id)}
                          aria-label={`Mở lại ${task.title}`}
                        >
                          <CheckCircle2 size={16} />
                        </button>
                        <span className="bento-task-title">{task.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* DocLens Card */}
            <div className="bento-card">
              <div className="bento-card-header">
                <h2 className="bento-card-title">
                  Đang đọc (DocLens)
                  <span className="bento-card-count">{openDocs.length}</span>
                </h2>
                <Link to="/reader" className="hub-link">
                  DocLens
                </Link>
              </div>

              {openDocs.length === 0 ? (
                <div className="bento-empty">
                  <p>Mở tài liệu PDF, Word hoặc bảng tính để đọc gọn và lưu tiến độ tự động.</p>
                  <Link to="/reader" className="bento-empty-btn">
                    Mở DocLens <ArrowRight size={13} />
                  </Link>
                </div>
              ) : (
                <div className="bento-doc-list">
                  {openDocs.slice(0, 3).map((doc) => {
                    const pct = readProgressByDoc[doc.id] ?? 0;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        className="bento-doc-row"
                        onClick={() => {
                          setActiveDocId(doc.id);
                          navigate('/reader');
                        }}
                      >
                        <span className="bento-doc-ext">
                          {getDocExtBadge(doc.extension)}
                        </span>
                        <span className="bento-doc-info">
                          <span className="bento-doc-top">
                            <span className="bento-doc-name">{doc.fileName}</span>
                            <span className="bento-doc-meta">
                              ~{doc.estimatedReadMinutes} phút · {pct}%
                            </span>
                          </span>
                          <span className="bento-bar" aria-hidden="true">
                            <span
                              className="bento-bar-fill"
                              style={{ transform: `scaleX(${pct / 100})`, display: 'block' }}
                            />
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Calendar Timeline */}
          <div className="bento-card bento-calendar-card">
            <div className="bento-card-header">
              <h2 className="bento-card-title">
                Lịch hôm nay
                <span className="bento-card-count">{todayEvents.length}</span>
              </h2>
              <Link to="/calendar" className="hub-link">
                Lịch
              </Link>
            </div>

            {allDayEvents.length > 0 && (
              <div className="bento-allday-row">
                {allDayEvents.map((evt) => (
                  <span key={evt.id} className="bento-allday-chip">
                    {evt.title}
                  </span>
                ))}
              </div>
            )}

            {todayEvents.length === 0 ? (
              <div className="bento-empty">
                <p>Chưa có sự kiện nào trong ngày. Dành riêng một khung giờ yên tĩnh để tập trung sâu.</p>
                <button
                  type="button"
                  className="bento-empty-btn"
                  onClick={() => void handleAddFocusBlock()}
                >
                  <Plus size={13} /> Thêm khung giờ tập trung
                </button>
              </div>
            ) : (
              <div className="bento-timeline-scroll">
                <ol className="timeline">
                  {timedEvents.map((evt, idx) => (
                    <Fragment key={evt.id}>
                      {idx === nowInsertIdx && (
                        <li className="timeline-now" aria-label={`Bây giờ ${nowTimeStr}`}>
                          <span className="timeline-now-label">Bây giờ · {nowTimeStr}</span>
                          <span className="timeline-now-line" aria-hidden="true" />
                        </li>
                      )}
                      <li className="timeline-item">
                        <span className="timeline-time">
                          {evt.startTime}–{evt.endTime}
                        </span>
                        <span className="timeline-title">{evt.title}</span>
                      </li>
                    </Fragment>
                  ))}
                  {nowInsertIdx === timedEvents.length && (
                    <li className="timeline-now" aria-label={`Bây giờ ${nowTimeStr}`}>
                      <span className="timeline-now-label">Bây giờ · {nowTimeStr}</span>
                      <span className="timeline-now-line" aria-hidden="true" />
                    </li>
                  )}
                </ol>
              </div>
            )}
          </div>
        </motion.section>

        {/* Row 3: Habits Heatmap + Quick Note / AI Lab */}
        <motion.section className="bento-row-bottom" variants={ITEM_VARIANTS}>
          <div className="bento-card">
            <div className="bento-card-header">
              <h2 className="bento-card-title">
                Thói quen
                <span className="bento-card-count">
                  {doneHabitsToday}/{habits.length}
                </span>
              </h2>
              <Link to="/habits" className="hub-link">
                Chi tiết
              </Link>
            </div>

            {habits.length === 0 ? (
              <div className="bento-empty">
                <p>Bắt đầu nhịp sống đều đặn với 3 thói quen cơ bản mỗi ngày.</p>
                <button
                  type="button"
                  className="bento-empty-btn"
                  onClick={() => void handleCreateSampleHabits()}
                >
                  <Plus size={13} /> Tạo 3 thói quen mẫu
                </button>
              </div>
            ) : (
              <div>
                <div className="habit-heatmap-head">
                  <span className="habit-day-col" style={{ textAlign: 'left' }}>
                    7 ngày qua
                  </span>
                  {last7Days.map((d) => (
                    <span
                      key={d.key}
                      className={`habit-day-col ${d.isToday ? 'is-today' : ''}`}
                    >
                      {d.label}
                    </span>
                  ))}
                  <span className="habit-day-col" style={{ textAlign: 'right' }}>
                    Chuỗi
                  </span>
                </div>

                <div className="habit-heatmap-rows">
                  {habits.slice(0, 5).map((h) => {
                    const streak = computeStreak(h.id, todayKey);
                    return (
                      <div key={h.id} className="habit-heatmap-row">
                        <span className="habit-name" title={h.title}>
                          {h.title}
                        </span>
                        {last7Days.map((d) => {
                          const done = habitLogs.some(
                            (l) =>
                              l.habitId === h.id &&
                              l.logDate === d.key &&
                              l.completed
                          );
                          return d.isToday ? (
                            <button
                              key={d.key}
                              type="button"
                              className={`habit-sq is-today ${done ? 'is-done' : ''}`}
                              onClick={() => void toggleHabitLog(h.id, todayKey)}
                              title={done ? 'Bỏ đánh dấu hôm nay' : 'Đánh dấu xong hôm nay'}
                              aria-label={`${h.title} hôm nay: ${done ? 'đã xong' : 'chưa xong'}`}
                            />
                          ) : (
                            <span
                              key={d.key}
                              className={`habit-sq ${done ? 'is-done' : ''}`}
                              aria-label={`${d.label}: ${done ? 'đã xong' : 'chưa xong'}`}
                            />
                          );
                        })}
                        <span className="habit-streak">{streak}d</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="bento-card bento-note-card">
            <div className="bento-card-header">
              <h2 className="bento-card-title">Ghi chú nhanh</h2>
              <div className="bento-note-meta">
                {activeModel && (
                  <span className="bento-model-tag" title={activeModel.name}>
                    {activeModel.name}
                  </span>
                )}
                <Link to="/ai-lab" className="hub-link">
                  AI Lab
                </Link>
              </div>
            </div>

            <textarea
              className="bento-note-area"
              rows={4}
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="Ghi lại ý tưởng, việc chợt nghĩ ra hoặc câu hỏi cho AI..."
              aria-label="Ghi chú nhanh"
            />

            <div className="bento-note-footer">
              <button
                type="button"
                className="bento-mic-inline"
                onClick={() => openVoice({ autoListen: true })}
                title="Ghi âm nhanh"
                aria-label="Ghi âm nhanh"
              >
                <Mic size={15} />
              </button>

              {noteSavedToast && (
                <span className="bento-note-saved">Đã lưu vào Inbox</span>
              )}

              <div className="bento-note-actions">
                <button
                  type="button"
                  className="bento-note-btn"
                  disabled={!quickNote.trim()}
                  onClick={() => void handleSaveNoteToInbox()}
                >
                  <Inbox size={13} />
                  <span>Lưu thành việc</span>
                </button>
                <button
                  type="button"
                  className="bento-note-btn"
                  disabled={!quickNote.trim()}
                  onClick={handleAskAiWithNote}
                >
                  <Sparkles size={13} />
                  <span>Hỏi AI</span>
                </button>
              </div>
            </div>
          </div>
        </motion.section>
      </motion.div>
    </div>
  );
}
