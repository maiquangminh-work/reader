import { useState } from 'react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Circle,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { APP_MODULES, type AppModuleId } from '../../shared/config/appConfig.ts';
import { isCloudAuthConfigured } from '../../shared/auth/supabaseClient.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../../shared/store/usePomodoroStore.ts';
import { formatTimer } from '../../app/PomodoroBar.tsx';
import { useReaderStore } from '../../store/useReaderStore.ts';
import { getLocalTodayKey, useTasksStore } from '../tasks/useTasksStore.ts';
import { useCalendarStore } from '../calendar/useCalendarStore.ts';
import { useHabitsStore } from '../habits/useHabitsStore.ts';

function ModuleIcon({ id, size = 18 }: { id: AppModuleId; size?: number }) {
  switch (id) {
    case 'tasks':
      return <CheckSquare size={size} />;
    case 'calendar':
      return <Calendar size={size} />;
    case 'habits':
      return <Activity size={size} />;
    case 'reader':
      return <BookOpen size={size} />;
    case 'ailab':
      return <Sparkles size={size} />;
    case 'finance':
      return <Wallet size={size} />;
    default:
      return <BookOpen size={size} />;
  }
}

export function HomePage() {
  const navigate = useNavigate();
  const enabledModules = useAppStore((s) => s.enabledModules);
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
  const pomoCompleted = usePomodoroStore((s) => s.completedToday);
  const pomoLastKey = usePomodoroStore((s) => s.lastDateKey);
  const togglePomo = usePomodoroStore((s) => s.toggleRunning);

  const [newTaskTitle, setNewTaskTitle] = useState('');

  const now = new Date();
  const todayKey = getLocalTodayKey();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const dateLabel = format(now, "EEEE, dd 'tháng' MM", { locale: vi });

  const featureModules = APP_MODULES.filter(
    (m) => m.group === 'modules' && enabledModules[m.id]
  );

  const todayTasks = tasks.filter(
    (t) => t.status !== 'done' && Boolean(t.dueDate && t.dueDate <= todayKey)
  );
  const todayEvents = events.filter((e) => e.dateKey === todayKey);
  const doneHabitsToday = habits.filter((h) =>
    habitLogs.some((l) => l.habitId === h.id && l.logDate === todayKey && l.completed)
  ).length;
  const completedSessions = pomoLastKey === todayKey ? pomoCompleted : 0;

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
          <div>
            <h1>{greeting}</h1>
            <p className="home-date">{dateLabel}</p>
          </div>

          <div className="home-hero-actions">
            <button
              type="button"
              className={`home-pomo-pill ${pomoRunning ? 'is-running' : ''}`}
              onClick={togglePomo}
              title="Bắt đầu hoặc tạm dừng phiên tập trung 25 phút"
            >
              {pomoRunning ? <Pause size={14} /> : <Play size={14} />}
              <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimer(pomoSeconds)}
              </span>
              {completedSessions > 0 && (
                <span style={{ fontWeight: 500, opacity: 0.78 }}>
                  ({completedSessions})
                </span>
              )}
            </button>

            {isCloudAuthConfigured && (
              <span className="status-pill is-ok">
                <ShieldCheck size={13} />
                <span>Đã đồng bộ</span>
              </span>
            )}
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
                  Xem tất cả
                </Link>
              </div>

              {todayTasks.length === 0 ? (
                <p className="settings-note" style={{ marginTop: 0, marginBottom: 12 }}>
                  Hôm nay đang gọn gàng. Thêm một việc mới bên dưới khi cần.
                </p>
              ) : (
                <div className="home-todo-list">
                  {todayTasks.slice(0, 6).map((task) => (
                    <div key={task.id} className="home-todo-item">
                      <button
                        type="button"
                        className="icon-btn-sm"
                        onClick={() => void toggleTaskDone(task.id)}
                        aria-label="Đánh dấu xong"
                      >
                        {task.status === 'done' ? (
                          <CheckCircle2 size={18} style={{ color: 'var(--ok-ink)' }} />
                        ) : (
                          <Circle size={18} />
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
                  placeholder="Thêm việc cho hôm nay..."
                />
                <button type="submit" className="hub-btn is-primary">
                  Thêm
                </button>
              </form>
            </div>

            <div className="hub-card">
              <div className="hub-card-header">
                <h2>Đang đọc gần đây</h2>
                <Link to="/reader" className="hub-link">
                  Mở DocLens
                </Link>
              </div>

              {openDocs.length === 0 ? (
                <p className="settings-note" style={{ margin: 0 }}>
                  Chưa có tài liệu nào đang mở. Mở DocLens để đọc PDF, Word, Excel hoặc ảnh scan.
                </p>
              ) : (
                <div className="home-recent-list">
                  {openDocs.slice(0, 4).map((doc) => {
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
                          {doc.estimatedReadMinutes} phút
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
                  Mở lịch
                </Link>
              </div>
              {todayEvents.length === 0 ? (
                <p className="settings-note" style={{ margin: 0 }}>
                  Chưa có sự kiện nào hôm nay. Bạn có thể xếp giờ từ danh sách việc.
                </p>
              ) : (
                <div className="home-todo-list" style={{ marginBottom: 0 }}>
                  {todayEvents.slice(0, 5).map((evt) => (
                    <div key={evt.id} className="home-todo-item">
                      <span
                        className="home-recent-meta"
                        style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}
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
                <p className="settings-note" style={{ margin: 0 }}>
                  Chưa có thói quen nào. Bắt đầu theo dõi chuỗi ngày của bạn tại mục Thói quen.
                </p>
              ) : (
                <div className="home-todo-list" style={{ marginBottom: 0 }}>
                  {habits.slice(0, 5).map((h) => {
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
                            <CheckCircle2 size={18} style={{ color: 'var(--ok-ink)' }} />
                          ) : (
                            <Circle size={18} />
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

        <section className="home-space-section">
          <h2 className="home-space-heading">Không gian</h2>
          <div className="home-space-dock">
            {featureModules.map((mod) => (
              <Link key={mod.id} to={mod.path} className="home-space-tile">
                <span className="home-module-icon">
                  <ModuleIcon id={mod.id} />
                </span>
                <strong>{mod.shortLabel === 'Đọc' ? 'DocLens' : mod.label}</strong>
                <span>{mod.description}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
