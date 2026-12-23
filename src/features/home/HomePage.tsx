import { useState } from 'react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../../shared/store/usePomodoroStore.ts';
import { formatTimer } from '../../app/PomodoroBar.tsx';
import { useReaderStore } from '../../store/useReaderStore.ts';
import { getLocalTodayKey, useTasksStore } from '../tasks/useTasksStore.ts';
import { useCalendarStore } from '../calendar/useCalendarStore.ts';
import { useHabitsStore } from '../habits/useHabitsStore.ts';

export function HomePage() {
  const navigate = useNavigate();
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const openDocs = useReaderStore((s) => s.openDocs);
  const frameMarks = useReaderStore((s) => s.frameMarks);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);

  const tasks = useTasksStore((s) => s.tasks);
  const addTask = useTasksStore((s) => s.addTask);
  const toggleTaskDone = useTasksStore((s) => s.toggleTaskDone);

  const events = useCalendarStore((s) => s.events);
  const habits = useHabitsStore((s) => s.habits);
  const habitLogs = useHabitsStore((s) => s.habitLogs);
  const toggleHabitLog = useHabitsStore((s) => s.toggleHabitLog);

  const pomoSeconds = usePomodoroStore((s) => s.secondsLeft);
  const pomoRunning = usePomodoroStore((s) => s.isRunning);
  const togglePomo = usePomodoroStore((s) => s.toggleRunning);

  const [newTaskTitle, setNewTaskTitle] = useState('');

  const now = new Date();
  const todayKey = getLocalTodayKey();
  const dateLabel = format(now, 'EEEE, dd/MM', { locale: vi });

  const todayTasks = tasks.filter(
    (t) => t.status !== 'done' && Boolean(t.dueDate && t.dueDate <= todayKey)
  );
  const todayEvents = events.filter((e) => e.dateKey === todayKey);
  const doneHabitsToday = habits.filter((h) =>
    habitLogs.some((l) => l.habitId === h.id && l.logDate === todayKey && l.completed)
  ).length;

  const handleQuickAddToday = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTaskTitle.trim();
    if (!clean) return;
    setNewTaskTitle('');
    await addTask({ title: clean, dueDate: todayKey });
  };

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <div className="home-title-inline">
            <h1>Hôm nay</h1>
            <span className="home-date-inline">{dateLabel}</span>
          </div>

          <div className="home-hero-actions">
            <button
              type="button"
              className={`home-pomo-pill ${pomoRunning ? 'is-running' : ''}`}
              onClick={togglePomo}
              title="Pomodoro"
            >
              {pomoRunning ? <Pause size={13} /> : <Play size={13} />}
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTimer(pomoSeconds)}
              </span>
            </button>

            <button
              type="button"
              className="hub-btn is-primary"
              onClick={() => setQuickCaptureOpen(true)}
            >
              <Plus size={15} /> Việc mới
            </button>
          </div>
        </header>

        <section className="home-desk-grid">
          <div className="home-desk-col">
            <div className="hub-card">
              <div className="hub-card-header">
                <h2>
                  Việc hôm nay
                  <span className="hub-count-soft">{todayTasks.length}</span>
                </h2>
                <Link to="/tasks" className="hub-link">
                  Tất cả
                </Link>
              </div>

              {todayTasks.length === 0 ? (
                <p className="home-empty-line">Chưa có việc nào.</p>
              ) : (
                <div className="home-todo-list">
                  {todayTasks.slice(0, 8).map((task) => (
                    <div key={task.id} className="home-todo-item">
                      <button
                        type="button"
                        className="icon-btn-sm"
                        onClick={() => void toggleTaskDone(task.id)}
                        aria-label="Xong"
                      >
                        {task.status === 'done' ? (
                          <CheckCircle2 size={17} style={{ color: 'var(--ok-ink)' }} />
                        ) : (
                          <Circle size={17} />
                        )}
                      </button>
                      <span>{task.title}</span>
                    </div>
                  ))}
                </div>
              )}

              <form
                className="home-inline-form"
                onSubmit={(e) => void handleQuickAddToday(e)}
              >
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Thêm việc..."
                />
                <button type="submit" className="hub-btn">
                  Thêm
                </button>
              </form>
            </div>

            <div className="hub-card">
              <div className="hub-card-header">
                <h2>Đang đọc</h2>
                <Link to="/reader" className="hub-link">
                  DocLens
                </Link>
              </div>

              {openDocs.length === 0 ? (
                <p className="home-empty-line">Chưa mở tài liệu.</p>
              ) : (
                <div className="home-recent-list">
                  {openDocs.slice(0, 5).map((doc) => {
                    const markCount = frameMarks.filter(
                      (f) => f.docId === doc.id
                    ).length;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        className="home-recent-item"
                        onClick={() => {
                          setActiveDocId(doc.id);
                          navigate('/reader');
                        }}
                      >
                        <span className="home-recent-title">{doc.fileName}</span>
                        <span className="home-recent-meta">
                          {markCount > 0 ? `${markCount} khung · ` : ''}
                          {doc.estimatedReadMinutes}p
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="home-desk-col">
            <div className="hub-card">
              <div className="hub-card-header">
                <h2>
                  Lịch hôm nay
                  <span className="hub-count-soft">{todayEvents.length}</span>
                </h2>
                <Link to="/calendar" className="hub-link">
                  Lịch
                </Link>
              </div>
              {todayEvents.length === 0 ? (
                <p className="home-empty-line">Không có lịch.</p>
              ) : (
                <div className="home-todo-list" style={{ marginBottom: 0 }}>
                  {todayEvents.slice(0, 6).map((evt) => (
                    <div key={evt.id} className="home-todo-item">
                      <span
                        className="home-recent-meta"
                        style={{ fontVariantNumeric: 'tabular-nums', minWidth: 48 }}
                      >
                        {evt.allDay ? 'Cả ngày' : evt.startTime}
                      </span>
                      <span>{evt.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="hub-card">
              <div className="hub-card-header">
                <h2>
                  Thói quen
                  <span className="hub-count-soft">
                    {doneHabitsToday}/{habits.length}
                  </span>
                </h2>
                <Link to="/habits" className="hub-link">
                  Chi tiết
                </Link>
              </div>
              {habits.length === 0 ? (
                <p className="home-empty-line">Chưa có thói quen.</p>
              ) : (
                <div className="home-todo-list" style={{ marginBottom: 0 }}>
                  {habits.slice(0, 6).map((h) => {
                    const done = habitLogs.some(
                      (l) => l.habitId === h.id && l.logDate === todayKey && l.completed
                    );
                    return (
                      <div key={h.id} className="home-todo-item">
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => void toggleHabitLog(h.id, todayKey)}
                          aria-label={done ? 'Bỏ tick' : 'Hoàn thành'}
                        >
                          {done ? (
                            <CheckCircle2 size={17} style={{ color: 'var(--ok-ink)' }} />
                          ) : (
                            <Circle size={17} />
                          )}
                        </button>
                        <span
                          style={{
                            textDecoration: done ? 'line-through' : 'none',
                            opacity: done ? 0.6 : 1,
                          }}
                        >
                          {h.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
