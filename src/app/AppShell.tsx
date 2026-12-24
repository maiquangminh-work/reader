import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckSquare,
  Home,
  Menu,
  Mic,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  APP_CONFIG,
  APP_MODULES,
  getProfileName,
  getProfileThemeKey,
  type AppModuleId,
} from '../shared/config/appConfig.ts';
import { useAppStore } from '../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../shared/store/usePomodoroStore.ts';
import { AmoreLogo } from '../shared/components/AmoreLogo.tsx';
import { getCommandShortcutLabel } from '../shared/utils/platform.ts';
import { getLocalTodayKey, useTasksStore } from '../features/tasks/useTasksStore.ts';
import { useCalendarStore } from '../features/calendar/useCalendarStore.ts';
import { useHabitsStore } from '../features/habits/useHabitsStore.ts';
import { useAiLabStore } from '../features/ailab/useAiLabStore.ts';
import { CommandPalette } from './CommandPalette.tsx';
import { PomodoroBar } from './PomodoroBar.tsx';
import { QuickCaptureModal } from './QuickCaptureModal.tsx';
import { VoiceOrb } from './VoiceOrb.tsx';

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
    case 'ailab':
      return <SlidersHorizontal size={size} />;
    case 'finance':
      return <Wallet size={size} />;
    case 'settings':
      return <Settings size={size} />;
  }
}

const PILL_SPRING = { duration: 0.2, ease: [0.23, 1, 0.32, 1] as const };
const MOOD_EMOJIS = ['😫', '😕', '😐', '🙂', '😄'] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const theme = useAppStore((s) => s.theme);
  const activeProfile = useAppStore((s) => s.activeProfile);
  const coupleMoods = useAppStore((s) => s.coupleMoods);
  const isRailCollapsed = useAppStore((s) => s.isRailCollapsed);
  const enabledModules = useAppStore((s) => s.enabledModules);
  const toggleRailCollapsed = useAppStore((s) => s.toggleRailCollapsed);
  const setTheme = useAppStore((s) => s.setTheme);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const openVoice = useAppStore((s) => s.openVoice);

  const pomoRunning = usePomodoroStore((s) => s.isRunning);
  const pomoOwner = usePomodoroStore((s) => s.ownerProfile);
  const todayKey = getLocalTodayKey();
  const sophieMood =
    coupleMoods.shared?.dateKey === todayKey
      ? MOOD_EMOJIS[coupleMoods.shared.mood - 1]
      : null;
  const lawrenceMood =
    coupleMoods.private?.dateKey === todayKey
      ? MOOD_EMOJIS[coupleMoods.private.mood - 1]
      : null;

  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const commandShortcut = getCommandShortcutLabel();

  useEffect(() => {
    void useTasksStore.getState().hydrate();
    void useCalendarStore.getState().hydrate();
    void useHabitsStore.getState().hydrate();
    void useAiLabStore.getState().hydrate();
  }, []);

  useEffect(() => {
    const profileKey = getProfileThemeKey(activeProfile);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-profile', profileKey);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const color =
        theme === 'dark'
          ? profileKey === 'lawrence'
            ? '#0A0F16'
            : '#0E0C0F'
          : profileKey === 'lawrence'
            ? '#3B82C4'
            : '#c85a7c';
      metaTheme.setAttribute('content', color);
    }
  }, [theme, activeProfile]);

  const toggleProfile = () => {
    setActiveProfile(activeProfile === 'shared' ? 'private' : 'shared');
  };

  const cycleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const themeToggleLabel =
    theme === 'dark'
      ? 'Đang ở chế độ tối · bấm để chuyển sang sáng'
      : 'Đang ở chế độ sáng · bấm để chuyển sang tối';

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

  const isPathActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <div className={`hub-shell ${isRailCollapsed ? 'is-rail-collapsed' : ''}`}>
      {/* Desktop App Rail */}
      <aside className="hub-rail" aria-label="Điều hướng chính">
        <div className="hub-rail-header">
          <Link to="/" className="hub-brand" title={APP_CONFIG.appName}>
            <span className="hub-brand-mark" aria-hidden="true">
              <AmoreLogo size={22} />
            </span>
            {!isRailCollapsed && (
              <span className="hub-brand-text">
                <strong>{APP_CONFIG.appName}</strong>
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
          <div className="profile-switcher" role="radiogroup" aria-label="Chọn không gian">
            <button
              type="button"
              role="radio"
              aria-checked={activeProfile === 'shared'}
              className={activeProfile === 'shared' ? 'is-active' : ''}
              onClick={() => setActiveProfile('shared')}
            >
              <span className="profile-dot is-sophie" aria-hidden="true" />
              <span>Sophie</span>
              {sophieMood && (
                <span className="profile-mood-emoji" aria-hidden="true">
                  {sophieMood}
                </span>
              )}
              {pomoRunning && pomoOwner === 'shared' && (
                <span
                  className="profile-focus-dot"
                  title="Đang tập trung Pomodoro"
                  aria-label="Đang tập trung Pomodoro"
                />
              )}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={activeProfile === 'private'}
              className={activeProfile === 'private' ? 'is-active' : ''}
              onClick={() => setActiveProfile('private')}
            >
              <span className="profile-dot is-lawrence" aria-hidden="true" />
              <span>Lawrence</span>
              {lawrenceMood && (
                <span className="profile-mood-emoji" aria-hidden="true">
                  {lawrenceMood}
                </span>
              )}
              {pomoRunning && pomoOwner === 'private' && (
                <span
                  className="profile-focus-dot"
                  title="Đang tập trung Pomodoro"
                  aria-label="Đang tập trung Pomodoro"
                />
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="profile-collapsed-btn"
            onClick={toggleProfile}
            title={`Đang ở ${getProfileName(activeProfile)} · bấm để chuyển`}
            aria-label={`Đang ở ${getProfileName(activeProfile)} · bấm để chuyển`}
          >
            <span
              className={`profile-dot ${
                activeProfile === 'private' ? 'is-lawrence' : 'is-sophie'
              }`}
              aria-hidden="true"
            />
            <span>{activeProfile === 'private' ? 'L' : 'S'}</span>
          </button>
        )}

        {!isRailCollapsed ? (
          <div className="hub-search-pill">
            <button
              type="button"
              className="hub-search-trigger"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <span className="hub-cmd-trigger-left">
                <Search size={13} />
                <span>Tìm...</span>
              </span>
              <span className="hub-kbd">{commandShortcut}</span>
            </button>
            <button
              type="button"
              className="hub-search-mic"
              onClick={() => openVoice({ autoListen: true })}
              title="Ghi âm nhanh"
              aria-label="Ghi âm nhanh"
            >
              <Mic size={15} />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="hub-nav-link is-compact"
              onClick={() => setCommandPaletteOpen(true)}
              title={`Tìm (${commandShortcut})`}
              aria-label="Tìm"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              className="hub-nav-link is-compact"
              onClick={() => openVoice({ autoListen: true })}
              title="Ghi âm nhanh"
              aria-label="Ghi âm nhanh"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
            >
              <Mic size={17} />
            </button>
          </>
        )}

        <nav className="hub-nav-group">
          {visibleMain.map((m) => {
            const active = isPathActive(m.path);
            return (
              <NavLink
                key={m.id}
                to={m.path}
                end
                title={m.label}
                className={`hub-nav-link ${active ? 'is-active' : ''} ${
                  isRailCollapsed ? 'is-compact' : ''
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="rail-active-pill"
                    className="rail-active-pill"
                    transition={PILL_SPRING}
                  />
                )}
                <ModuleNavIcon id={m.id} />
                {!isRailCollapsed && <span>{m.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="hub-nav-divider" aria-hidden="true" />

        <nav className="hub-nav-group">
          {visibleModules.map((m) => {
            const active = isPathActive(m.path);
            return (
              <NavLink
                key={m.id}
                to={m.path}
                title={m.label}
                className={`hub-nav-link ${active ? 'is-active' : ''} ${
                  isRailCollapsed ? 'is-compact' : ''
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="rail-active-pill"
                    className="rail-active-pill"
                    transition={PILL_SPRING}
                  />
                )}
                <ModuleNavIcon id={m.id} />
                {!isRailCollapsed && <span>{m.label}</span>}
                {!isRailCollapsed && m.phase !== 'ready' && (
                  <span className="hub-nav-badge">Sắp có</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="hub-rail-footer">
          {!isRailCollapsed ? (
            <div className="theme-toggle" role="radiogroup" aria-label="Giao diện">
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'light'}
                className={theme === 'light' ? 'is-active' : ''}
                onClick={() => setTheme('light')}
              >
                <Sun size={13} />
                <span>Sáng</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'dark'}
                className={theme === 'dark' ? 'is-active' : ''}
                onClick={() => setTheme('dark')}
              >
                <Moon size={13} />
                <span>Tối</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="hub-theme-btn"
              onClick={cycleTheme}
              title={themeToggleLabel}
              aria-label={themeToggleLabel}
              style={{ justifyContent: 'center' }}
            >
              {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          )}

          {visibleSystem.map((m) => {
            const active = isPathActive(m.path);
            return (
              <NavLink
                key={m.id}
                to={m.path}
                title={m.label}
                className={`hub-nav-link ${active ? 'is-active' : ''} ${
                  isRailCollapsed ? 'is-compact' : ''
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="rail-active-pill"
                    className="rail-active-pill"
                    transition={PILL_SPRING}
                  />
                )}
                <ModuleNavIcon id={m.id} />
                {!isRailCollapsed && <span>{m.label}</span>}
              </NavLink>
            );
          })}
        </div>
      </aside>

      {/* Mobile Frosted Header */}
      <header className="hub-mobile-header">
        <Link to="/" className="hub-brand">
          <span className="hub-brand-mark" aria-hidden="true">
            <AmoreLogo size={22} />
          </span>
          <span className="hub-brand-text">
            <strong>{APP_CONFIG.appName}</strong>
          </span>
        </Link>
        <div className="hub-mobile-actions">
          <button
            type="button"
            className="profile-mobile-pill"
            onClick={toggleProfile}
            aria-label={`Đang ở ${getProfileName(activeProfile)} · bấm để chuyển`}
            title={`Chuyển giữa Sophie và Lawrence`}
          >
            <span
              className={`profile-dot ${
                activeProfile === 'private' ? 'is-lawrence' : 'is-sophie'
              }`}
              aria-hidden="true"
            />
            <span>{getProfileName(activeProfile)}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => openVoice({ autoListen: true })}
            aria-label="Ghi âm nhanh"
            title="Ghi âm nhanh"
          >
            <Mic size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Tìm nhanh"
            title={`Tìm nhanh (${commandShortcut})`}
          >
            <Search size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={cycleTheme}
            aria-label={themeToggleLabel}
            title={themeToggleLabel}
          >
            {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="hub-main">{children}</main>

      {/* Mobile Frosted Floating Bottom Nav */}
      <nav className="hub-bottom-nav" aria-label="Điều hướng di động">
        {mobilePrimary.map((m) => {
          const active = isPathActive(m.path);
          return (
            <NavLink
              key={m.id}
              to={m.path}
              end={m.path === '/'}
              className={`hub-bottom-btn ${active ? 'is-active' : ''}`}
            >
              {active && (
                <motion.span
                  layoutId="bottom-active-pill"
                  className="bottom-active-pill"
                  transition={PILL_SPRING}
                />
              )}
              <ModuleNavIcon id={m.id} size={19} />
              <span>{m.shortLabel}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          className={`hub-bottom-btn ${isMoreOpen ? 'is-active' : ''}`}
          onClick={() => setIsMoreOpen((v) => !v)}
        >
          <Menu size={19} />
          <span>Thêm</span>
        </button>
      </nav>

      {/* Mobile Animated Bottom Sheet */}
      <AnimatePresence>
        {isMoreOpen && (
          <motion.div
            className="hub-more-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setIsMoreOpen(false)}
          >
            <motion.div
              className="hub-more-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="hub-more-header">
                <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 500 }}>
                  Tất cả chức năng
                </strong>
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CommandPalette />
      <QuickCaptureModal />
      <PomodoroBar />
      <VoiceOrb />
    </div>
  );
}
