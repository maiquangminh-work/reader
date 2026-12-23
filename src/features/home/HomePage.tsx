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
  ShieldAlert,
  ShieldCheck,
  Timer,
  Users,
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
    case 'finance':
      return <Wallet size={size} />;
    default:
      return <BookOpen size={size} />;
  }
}

export function HomePage() {
  const navigate = useNavigate();
  const enabledModules = useAppStore((s) => s.enabledModules);
  const defaultVisibility = useAppStore((s) => s.defaultVisibility);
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
  const dateLabel = format(now, "EEEE, dd 'tháng' MM, yyyy", { locale: vi });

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

          <div className="home-status-row">
            <span className="status-pill">
              <Users size={13} />
              <span>
                Mặc định: {defaultVisibility === 'shared' ? 'Dùng chung' : 'Riêng tư'}
              </span>
            </span>
            <span
              className={`status-pill ${isCloudAuthConfigured ? 'is-ok' : 'is-warn'}`}
            >
              {isCloudAuthConfigured ? (
                <>
                  <ShieldCheck size={13} />
                  <span>Supabase Auth + MFA sẵn sàng</span>
                </>
              ) : (
                <>
                  <ShieldAlert size={13} />
                  <span>Chế độ local (chưa gắn Cloud)</span>
                </>
              )}
            </span>
          </div>
        </header>

        <section className="home-widget-grid">
          <div className="hub-card">
            <div className="hub-card-header">
              <h2>
                <CheckSquare size={16} /> Việc hôm nay ({todayTasks.length})
              </h2>
              <Link to="/tasks" className="hub-link">
                Xem tất cả →
              </Link>
            </div>

            {todayTasks.length === 0 ? (
              <p className="settings-note" style={{ marginTop: 0, marginBottom: 10 }}>
                Không có việc tồn đọng hôm nay. Thêm nhanh bên dưới nếu cần.
              </p>
            ) : (
              <div className="home-todo-list">
                {todayTasks.slice(0, 5).map((task) => (
                  <div key={task.id} className="home-todo-item">
                    <button
                      type="button"
                      className="icon-btn-sm"
                      onClick={() => void toggleTaskDone(task.id)}
                      aria-label="Đánh dấu xong"
                    >
                      {task.status === 'done' ? (
                        <CheckCircle2 size={17} />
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
                placeholder="+ Thêm việc cho hôm nay..."
              />
              <button type="submit" className="hub-btn is-primary">
                Thêm
              </button>
            </form>
          </div>

          <div className="hub-card">
            <div className="hub-card-header">
              <h2>
                <Calendar size={16} /> Lịch hôm nay ({todayEvents.length})
              </h2>
              <Link to="/calendar" className="hub-link">
                Mở Lịch →
              </Link>
            </div>
            {todayEvents.length === 0 ? (
              <p className="settings-note" style={{ margin: 0 }}>
                Chưa có sự kiện nào trong hôm nay. Bạn có thể xếp giờ từ danh sách Task trong mục <strong>Lịch &amp; Kế hoạch</strong>.
              </p>
            ) : (
              <div className="home-todo-list">
                {todayEvents.slice(0, 5).map((evt) => (
                  <div key={evt.id} className="home-todo-item">
                    <span className="home-recent-meta">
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
                <Activity size={16} /> Thói quen ({doneHabitsToday}/{habits.length})
              </h2>
              <Link to="/habits" className="hub-link">
                Xem chi tiết →
              </Link>
            </div>
            {habits.length === 0 ? (
              <p className="settings-note" style={{ margin: 0 }}>
                Chưa có thói quen nào. Vào mục <strong>Thói quen &amp; Sức khỏe</strong> để tạo mới.
              </p>
            ) : (
              <div className="home-todo-list">
                {habits.slice(0, 4).map((h) => {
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
                          opacity: done ? 0.65 : 1,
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

          <div className="hub-card">
            <div className="hub-card-header">
              <h2>
                <Timer size={16} /> Tập trung (Pomodoro)
              </h2>
              <span className="home-recent-meta">
                {completedSessions} phiên hôm nay
              </span>
            </div>
            <div className="home-pomo-summary">
              <span className="home-pomo-clock">{formatTimer(pomoSeconds)}</span>
              <button
                type="button"
                className="hub-btn is-primary"
                onClick={togglePomo}
              >
                {pomoRunning ? (
                  <>
                    <Pause size={15} /> Tạm dừng
                  </>
                ) : (
                  <>
                    <Play size={15} /> Bắt đầu 25 phút
                  </>
                )}
              </button>
            </div>
            <p className="settings-note">
              Bộ đếm vẫn chạy xuyên suốt khi bạn chuyển sang <strong>DocLens</strong> hay các mục khác.
            </p>
          </div>
        </section>

        <section>
          <h2 className="home-section-title">Nhóm chức năng</h2>
          <div className="home-module-grid">
            {featureModules.map((mod) => (
              <Link key={mod.id} to={mod.path} className="home-module-card">
                <div className="home-module-card-top">
                  <span className="home-module-icon">
                    <ModuleIcon id={mod.id} />
                  </span>
                  <span
                    className={`home-phase-pill ${
                      mod.phase === 'ready' ? 'is-ready' : ''
                    }`}
                  >
                    {mod.phase === 'ready' ? 'Sẵn sàng' : 'Giai đoạn 3'}
                  </span>
                </div>
                <h3>{mod.label}</h3>
                <p>{mod.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="home-widget-grid">
          <div className="hub-card">
            <div className="hub-card-header">
              <h2>
                <BookOpen size={16} /> Đang đọc gần đây (DocLens)
              </h2>
              <Link to="/reader" className="hub-link">
                Mở DocLens →
              </Link>
            </div>

            {openDocs.length === 0 ? (
              <p className="settings-note" style={{ margin: 0 }}>
                Chưa có tài liệu nào đang mở. Vào <strong>DocLens</strong> để tải file PDF, Word, Excel hoặc ảnh scan.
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
                        ~{doc.estimatedReadMinutes}p
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="hub-card">
            <div className="hub-card-header">
              <h2>
                <ShieldCheck size={16} /> Lộ trình tiếp theo
              </h2>
              <Link to="/settings" className="hub-link">
                Cài đặt →
              </Link>
            </div>
            <p className="settings-note" style={{ marginTop: 0 }}>
              <strong>Đã sẵn sàng:</strong> Home, Công việc &amp; Pomodoro, Lịch &amp; Time Blocking, Thói quen &amp; Sức khỏe, DocLens, PWA iOS/Android &amp; SQL/RLS.
            </p>
            <p className="settings-note">
              Tiếp theo: <strong>Tài chính &amp; OCR hóa đơn</strong> (Giai đoạn 3) → gắn <strong>Supabase &amp; Cloudflare Access</strong>.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
