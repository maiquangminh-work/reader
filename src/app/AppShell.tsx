import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckSquare,
  Home,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
  Wallet,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import {
  APP_CONFIG,
  APP_MODULES,
  type AppModuleId,
} from '../shared/config/appConfig.ts';
import { useAppStore } from '../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../shared/store/usePomodoroStore.ts';
import { useTasksStore } from '../features/tasks/useTasksStore.ts';
import { useCalendarStore } from '../features/calendar/useCalendarStore.ts';
import { useHabitsStore } from '../features/habits/useHabitsStore.ts';
import { CommandPalette } from './CommandPalette.tsx';
import { PomodoroBar } from './PomodoroBar.tsx';
import { QuickCaptureModal } from './QuickCaptureModal.tsx';

function ModuleNavIcon({ id, size = 17 }: { id: AppModuleId; size?: number }) {
  switch (id) {
    case 'home':
      return <Home size={size} />;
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
    case 'settings':
      return <Settings size={size} />;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useAppStore((s) => s.theme);
  const isRailCollapsed = useAppStore((s) => s.isRailCollapsed);
  const enabledModules = useAppStore((s) => s.enabledModules);
  const toggleRailCollapsed = useAppStore((s) => s.toggleRailCollapsed);
  const setTheme = useAppStore((s) => s.setTheme);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const pomoRunning = usePomodoroStore((s) => s.isRunning);
  const pomoOpen = usePomodoroStore((s) => s.isOpen);
  const setPomoOpen = usePomodoroStore((s) => s.setOpen);

  const [isMoreOpen, setIsMoreOpen] = useState(false);

  useEffect(() => {
    void useTasksStore.getState().hydrate();
    void useCalendarStore.getState().hydrate();
    void useHabitsStore.getState().hydrate();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#1f191d' : theme === 'cream' ? '#a6623e' : '#c85a7c'
      );
    }
  }, [theme]);

  const cycleTheme = () => {
    setTheme(theme === 'rose' ? 'dark' : theme === 'dark' ? 'cream' : 'rose');
  };

  const visibleMain = APP_MODULES.filter((m) => m.group === 'main');
  const visibleModules = APP_MODULES.filter(
    (m) => m.group === 'modules' && enabledModules[m.id]
  );
  const visibleSystem = APP_MODULES.filter((m) => m.group === 'system');

  const mobilePrimary = APP_MODULES.filter(
    (m) => m.mobilePrimary && (m.alwaysEnabled || enabledModules[m.id])
  );
  const mobileMore = APP_MODULES.filter(
    (m) => !m.mobilePrimary && (m.alwaysEnabled || enabledModules[m.id])
  );

  return (
    <div className={`hub-shell ${isRailCollapsed ? 'is-rail-collapsed' : ''}`}>
      {/* Desktop App Rail */}
      <aside className="hub-rail" aria-label="Điều hướng chính">
        <div className="hub-rail-header">
          <Link to="/" className="hub-brand" title={APP_CONFIG.appName}>
            <span className="hub-brand-mark" aria-hidden="true">
              H
            </span>
            {!isRailCollapsed && (
              <span className="hub-brand-text">
                <strong>{APP_CONFIG.appName}</strong>
                <span>{APP_CONFIG.appSubtitle}</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            className="icon-btn-sm"
            onClick={toggleRailCollapsed}
            title={isRailCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
          >
            {isRailCollapsed ? (
              <PanelLeftOpen size={15} />
            ) : (
              <PanelLeftClose size={15} />
            )}
          </button>
        </div>

        {!isRailCollapsed ? (
          <>
            <div className="hub-quick-actions">
              <button
                type="button"
                className="hub-quick-btn"
                onClick={() => setQuickCaptureOpen(true)}
                title="Thêm việc nhanh (Alt+N)"
              >
                <Plus size={14} /> Thêm nhanh
              </button>
              <button
                type="button"
                className={`hub-quick-icon-btn ${pomoRunning || pomoOpen ? 'is-active' : ''}`}
                onClick={() => setPomoOpen(!pomoOpen)}
                title="Bộ đếm Pomodoro"
                aria-label="Mở Pomodoro"
              >
                <Timer size={15} />
              </button>
            </div>
            <button
              type="button"
              className="hub-cmd-trigger"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <span className="hub-cmd-trigger-left">
                <Search size={13} />
                <span>Tìm nhanh...</span>
              </span>
              <span className="hub-kbd">Ctrl K</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="hub-quick-btn"
              onClick={() => setQuickCaptureOpen(true)}
              title="Thêm việc nhanh (Alt+N)"
              aria-label="Thêm nhanh"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className="hub-nav-link is-compact"
              onClick={() => setCommandPaletteOpen(true)}
              title="Tìm nhanh (Ctrl+K)"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
            >
              <Search size={17} />
            </button>
          </>
        )}

        <nav className="hub-nav-group">
          {visibleMain.map((m) => (
            <NavLink
              key={m.id}
              to={m.path}
              end
              title={m.label}
              className={({ isActive }) =>
                `hub-nav-link ${isActive ? 'is-active' : ''} ${
                  isRailCollapsed ? 'is-compact' : ''
                }`
              }
            >
              <ModuleNavIcon id={m.id} />
              {!isRailCollapsed && <span>{m.label}</span>}
            </NavLink>
          ))}
        </nav>

        <nav className="hub-nav-group">
          {!isRailCollapsed && (
            <span className="hub-nav-group-label">Chức năng</span>
          )}
          {visibleModules.map((m) => (
            <NavLink
              key={m.id}
              to={m.path}
              title={m.label}
              className={({ isActive }) =>
                `hub-nav-link ${isActive ? 'is-active' : ''} ${
                  isRailCollapsed ? 'is-compact' : ''
                }`
              }
            >
              <ModuleNavIcon id={m.id} />
              {!isRailCollapsed && <span>{m.label}</span>}
              {!isRailCollapsed && m.phase !== 'ready' && (
                <span className="hub-nav-badge">Sắp có</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="hub-rail-footer">
          <button
            type="button"
            className="hub-theme-btn"
            onClick={cycleTheme}
            title="Chuyển nhanh giao diện (Rose / Dark / Cream)"
            style={isRailCollapsed ? { justifyContent: 'center' } : undefined}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {!isRailCollapsed && (
              <span>
                Giao diện:{' '}
                {theme === 'rose'
                  ? 'Rose'
                  : theme === 'cream'
                    ? 'Cream'
                    : 'Dark'}
              </span>
            )}
          </button>

          {visibleSystem.map((m) => (
            <NavLink
              key={m.id}
              to={m.path}
              title={m.label}
              className={({ isActive }) =>
                `hub-nav-link ${isActive ? 'is-active' : ''} ${
                  isRailCollapsed ? 'is-compact' : ''
                }`
              }
            >
              <ModuleNavIcon id={m.id} />
              {!isRailCollapsed && <span>{m.label}</span>}
            </NavLink>
          ))}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="hub-mobile-header">
        <Link to="/" className="hub-brand">
          <span className="hub-brand-mark" aria-hidden="true">
            H
          </span>
          <span className="hub-brand-text">
            <strong>{APP_CONFIG.appName}</strong>
          </span>
        </Link>
        <div className="hub-mobile-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setQuickCaptureOpen(true)}
            aria-label="Thêm nhanh"
          >
            <Plus size={19} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setPomoOpen(!pomoOpen)}
            aria-label="Pomodoro"
          >
            <Timer size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Tìm nhanh"
          >
            <Search size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={cycleTheme}
            aria-label="Đổi giao diện"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="hub-main">{children}</main>

      {/* Mobile Bottom Nav */}
      <nav className="hub-bottom-nav" aria-label="Điều hướng di động">
        {mobilePrimary.map((m) => (
          <NavLink
            key={m.id}
            to={m.path}
            end={m.path === '/'}
            className={({ isActive }) =>
              `hub-bottom-btn ${isActive ? 'is-active' : ''}`
            }
          >
            <ModuleNavIcon id={m.id} size={19} />
            <span>{m.shortLabel}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`hub-bottom-btn ${isMoreOpen ? 'is-active' : ''}`}
          onClick={() => setIsMoreOpen((v) => !v)}
        >
          <Menu size={19} />
          <span>Thêm</span>
        </button>
      </nav>

      {/* Mobile "Thêm" Sheet */}
      {isMoreOpen && (
        <div
          className="hub-more-backdrop"
          onClick={() => setIsMoreOpen(false)}
        >
          <div
            className="hub-more-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hub-more-header">
              <strong>Tất cả chức năng</strong>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setIsMoreOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            {mobileMore.map((m) => (
              <NavLink
                key={m.id}
                to={m.path}
                onClick={() => setIsMoreOpen(false)}
                className={({ isActive }) =>
                  `hub-nav-link ${isActive ? 'is-active' : ''}`
                }
              >
                <ModuleNavIcon id={m.id} />
                <span>{m.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}

      <CommandPalette />
      <QuickCaptureModal />
      <PomodoroBar />
    </div>
  );
}
