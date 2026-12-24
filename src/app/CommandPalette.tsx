import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  Home,
  Maximize2,
  Mic,
  Moon,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Timer,
  User,
  Wallet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { APP_MODULES, type AppModuleId } from '../shared/config/appConfig.ts';
import { useAppStore } from '../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../shared/store/usePomodoroStore.ts';
import { useReaderStore } from '../store/useReaderStore.ts';
import {
  getLocalTodayKey,
  useTasksStore,
} from '../features/tasks/useTasksStore.ts';
import { useCalendarStore } from '../features/calendar/useCalendarStore.ts';
import { useHabitsStore } from '../features/habits/useHabitsStore.ts';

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
      return <SlidersHorizontal size={15} />;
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
  const activeProfile = useAppStore((s) => s.activeProfile);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const enabledModules = useAppStore((s) => s.enabledModules);
  const openVoice = useAppStore((s) => s.openVoice);

  const openDocs = useReaderStore((s) => s.openDocs);
  const setActiveDocId = useReaderStore((s) => s.setActiveDocId);
  const setActiveBlockId = useReaderStore((s) => s.setActiveBlockId);
  const tasks = useTasksStore((s) => s.tasks);
  const addTask = useTasksStore((s) => s.addTask);
  const events = useCalendarStore((s) => s.events);
  const habits = useHabitsStore((s) => s.habits);
  const toggleHabitLog = useHabitsStore((s) => s.toggleHabitLog);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const togglePomoRunning = usePomodoroStore((s) => s.toggleRunning);
  const setZenOpen = usePomodoroStore((s) => s.setZenOpen);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const todayKey = getLocalTodayKey();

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
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const items = useMemo(() => {
    const rawTrimmed = query.trim();
    const q = rawTrimmed.toLowerCase();
    const list: Array<{
      id: string;
      label: string;
      sub: string;
      icon: ReactNode;
      run: () => void;
    }> = [];

    if (q.startsWith('thêm ') || rawTrimmed.startsWith('+ ')) {
      const taskTitle = rawTrimmed.startsWith('+ ')
        ? rawTrimmed.slice(2).trim()
        : rawTrimmed.slice(5).trim();
      if (taskTitle.length > 0) {
        list.push({
          id: 'act-instant-task',
          label: `Tạo nhanh việc: "${taskTitle}"`,
          sub: `Hôm nay · ${activeProfile === 'private' ? 'Lawrence' : 'Sophie'}`,
          icon: <Plus size={15} />,
          run: () => {
            void addTask({
              title: taskTitle,
              dueDate: todayKey,
              visibility: activeProfile,
            }).then(() => {
              setOpen(false);
              navigate('/tasks');
            });
          },
        });
      }
    }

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
        id: 'act-switch-sophie',
        label: 'Chuyển sang Sophie',
        sub: activeProfile === 'shared' ? 'Đang dùng' : 'Không gian hồng',
        icon: <User size={15} />,
        run: () => {
          setActiveProfile('shared');
          setOpen(false);
        },
      },
      {
        id: 'act-switch-lawrence',
        label: 'Chuyển sang Lawrence',
        sub: activeProfile === 'private' ? 'Đang dùng' : 'Không gian xanh',
        icon: <User size={15} />,
        run: () => {
          setActiveProfile('private');
          setOpen(false);
        },
      },
      {
        id: 'act-zen-pomo',
        label: 'Mở Zen Focus Mode (Pomodoro)',
        sub: 'Toàn màn hình',
        icon: <Maximize2 size={15} />,
        run: () => {
          setZenOpen(true);
          setOpen(false);
        },
      },
      {
        id: 'act-voice',
        label: 'Mở trợ lý giọng nói (Voice)',
        sub: 'Ghi âm nhanh',
        icon: <Mic size={15} />,
        run: () => {
          setOpen(false);
          openVoice({ autoListen: true });
        },
      },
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
      if (!q || act.label.toLowerCase().includes(q) || act.sub.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    for (const habit of habits) {
      if (q && habit.visibility === activeProfile && habit.title.toLowerCase().includes(q)) {
        list.push({
          id: `habit-${habit.id}`,
          label: habit.title,
          sub: 'Check-in thói quen hôm nay',
          icon: <Activity size={15} />,
          run: () => {
            void toggleHabitLog(habit.id, todayKey);
            setOpen(false);
          },
        });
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

    if (q.length >= 2) {
      let blockMatches = 0;
      for (const doc of openDocs) {
        if (blockMatches >= 8) break;
        for (const blk of doc.blocks) {
          if (blockMatches >= 8) break;
          if (blk.kind !== 'heading' && blk.kind !== 'paragraph' && blk.kind !== 'list-item') {
            continue;
          }
          if (blk.text.toLowerCase().includes(q)) {
            blockMatches += 1;
            const excerpt = blk.text.trim().slice(0, 72);
            list.push({
              id: `blk-${doc.id}-${blk.id}`,
              label: excerpt,
              sub: `DocLens · ${doc.fileName}`,
              icon: <BookOpen size={15} />,
              run: () => {
                setActiveDocId(doc.id);
                setActiveBlockId(null);
                navigate('/reader');
                setOpen(false);
                window.requestAnimationFrame(() => {
                  setActiveBlockId(blk.id);
                });
              },
            });
          }
        }
      }
    }

    const themeMatches = [
      { id: 'theme-light', label: 'Đổi giao diện: Sáng', value: 'light' as const },
      { id: 'theme-dark', label: 'Đổi giao diện: Tối', value: 'dark' as const },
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
    activeProfile,
    addTask,
    enabledModules,
    events,
    habits,
    navigate,
    openDocs,
    openVoice,
    query,
    setActiveBlockId,
    setActiveDocId,
    setActiveProfile,
    setOpen,
    setQuickCaptureOpen,
    setTheme,
    setZenOpen,
    tasks,
    theme,
    todayKey,
    toggleHabitLog,
    togglePomoRunning,
  ]);

  const safeActiveIndex = items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1);

  useEffect(() => {
    const el = itemRefs.current[safeActiveIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [safeActiveIndex, items.length]);

  const handleModalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length === 0 ? 0 : (prev + 1) % items.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length === 0 ? 0 : (prev - 1 + items.length) % items.length
      );
    } else if (e.key === 'Enter' && e.target === inputRef.current) {
      e.preventDefault();
      const target = items[safeActiveIndex];
      if (target) target.run();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh và chuyển mục"
      onClick={() => setOpen(false)}
    >
      <div
        className="cmd-modal"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleModalKeyDown}
      >
        <div className="cmd-input-row">
          <Search size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Đi tới mục, gõ 'thêm ...' để tạo việc, tìm tài liệu..."
          />
          <span className="hub-kbd">ESC</span>
        </div>
        <div className="cmd-list" role="listbox">
          {items.length === 0 ? (
            <p className="muted-note">Không tìm thấy kết quả phù hợp.</p>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={idx === safeActiveIndex}
                className={`cmd-item ${idx === safeActiveIndex ? 'is-selected' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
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
