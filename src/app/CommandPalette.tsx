import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  Home,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Wallet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { APP_MODULES, type AppModuleId } from '../shared/config/appConfig.ts';
import { useAppStore } from '../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../shared/store/usePomodoroStore.ts';
import { useReaderStore } from '../store/useReaderStore.ts';
import { useTasksStore } from '../features/tasks/useTasksStore.ts';
import { useCalendarStore } from '../features/calendar/useCalendarStore.ts';

function getIcon(id: AppModuleId) {
  switch (id) {
    case 'home':
      return <Home size={15} />;
    case 'tasks':
      return <CheckSquare size={15} />;
    case 'calendar':
      return <Calendar size={15} />;
    case 'habits':
      return <Activity size={15} />;
    case 'reader':
      return <BookOpen size={15} />;
    case 'ailab':
      return <Sparkles size={15} />;
    case 'finance':
      return <Wallet size={15} />;
    case 'settings':
      return <Settings size={15} />;
  }
}

export function CommandPalette() {
  const navigate = useNavigate();
  const isOpen = useAppStore((s) => s.isCommandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const enabledModules = useAppStore((s) => s.enabledModules);

  const openDocs = useReaderStore((s) => s.openDocs);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);
  const tasks = useTasksStore((s) => s.tasks);
  const events = useCalendarStore((s) => s.events);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const togglePomoRunning = usePomodoroStore((s) => s.toggleRunning);

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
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
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<{
      id: string;
      label: string;
      sub: string;
      icon: ReactNode;
      run: () => void;
    }> = [];

    for (const mod of APP_MODULES) {
      if (!mod.alwaysEnabled && !enabledModules[mod.id]) continue;
      if (
        !q ||
        mod.label.toLowerCase().includes(q) ||
        mod.shortLabel.toLowerCase().includes(q) ||
        mod.description.toLowerCase().includes(q)
      ) {
        list.push({
          id: `mod-${mod.id}`,
          label: mod.label,
          sub: mod.path,
          icon: getIcon(mod.id),
          run: () => {
            navigate(mod.path);
            setOpen(false);
          },
        });
      }
    }

    const quickActions = [
      {
        id: 'act-new-task',
        label: '+ Thêm việc mới (Quick Capture)',
        sub: 'Alt+N',
        icon: <Plus size={15} />,
        run: () => {
          setOpen(false);
          setQuickCaptureOpen(true);
        },
      },
      {
        id: 'act-pomo',
        label: 'Mở / Tạm dừng Pomodoro',
        sub: 'Tập trung',
        icon: <Timer size={15} />,
        run: () => {
          togglePomoRunning();
          setOpen(false);
        },
      },
    ];
    for (const act of quickActions) {
      if (!q || act.label.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    for (const task of tasks.filter((t) => t.status !== 'done').slice(0, 8)) {
      if (q && task.title.toLowerCase().includes(q)) {
        list.push({
          id: `task-${task.id}`,
          label: task.title,
          sub: task.dueDate ?? 'Inbox',
          icon: <CheckSquare size={15} />,
          run: () => {
            navigate('/tasks');
            setOpen(false);
          },
        });
      }
    }

    for (const evt of events.slice(0, 8)) {
      if (q && evt.title.toLowerCase().includes(q)) {
        list.push({
          id: `evt-${evt.id}`,
          label: evt.title,
          sub: evt.dateKey,
          icon: <Calendar size={15} />,
          run: () => {
            navigate('/calendar');
            setOpen(false);
          },
        });
      }
    }

    for (const doc of openDocs) {
      if (!q || doc.fileName.toLowerCase().includes(q)) {
        list.push({
          id: `doc-${doc.id}`,
          label: doc.fileName,
          sub: 'DocLens',
          icon: <FileText size={15} />,
          run: () => {
            setActiveDocId(doc.id);
            navigate('/reader');
            setOpen(false);
          },
        });
      }
    }

    const themeMatches = [
      { id: 'theme-rose', label: 'Đổi giao diện: Pastel Rose', value: 'rose' as const },
      { id: 'theme-cream', label: 'Đổi giao diện: Warm Cream', value: 'cream' as const },
      { id: 'theme-dark', label: 'Đổi giao diện: Dark Mode', value: 'dark' as const },
    ];
    for (const t of themeMatches) {
      if (!q || t.label.toLowerCase().includes(q)) {
        list.push({
          id: t.id,
          label: t.label,
          sub: theme === t.value ? 'Đang dùng' : 'Giao diện',
          icon: t.value === 'dark' ? <Moon size={15} /> : <Sun size={15} />,
          run: () => {
            setTheme(t.value);
            setOpen(false);
          },
        });
      }
    }

    return list;
  }, [
    enabledModules,
    events,
    navigate,
    openDocs,
    query,
    setActiveDocId,
    setOpen,
    setQuickCaptureOpen,
    setTheme,
    tasks,
    theme,
    togglePomoRunning,
  ]);

  if (!isOpen) return null;

  return (
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh và chuyển mục"
      onClick={() => setOpen(false)}
    >
      <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <Search size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Đi tới mục, tìm tài liệu đang mở, đổi giao diện..."
          />
          <span className="hub-kbd">ESC</span>
        </div>
        <div className="cmd-list">
          {items.length === 0 ? (
            <p className="muted-note">Không tìm thấy kết quả phù hợp.</p>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="cmd-item"
                onClick={item.run}
              >
                <span className="cmd-item-left">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                <span className="cmd-item-sub">{item.sub}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
