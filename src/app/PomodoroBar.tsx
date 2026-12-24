import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { getProfileName } from '../shared/config/appConfig.ts';
import { useAppStore } from '../shared/store/useAppStore.ts';
import {
  POMODORO_DURATIONS,
  usePomodoroStore,
  type AmbientSoundId,
  type PomodoroMode,
} from '../shared/store/usePomodoroStore.ts';
import {
  ambientAudioController,
  getAudioContextCtor,
} from '../shared/utils/ambientAudio.ts';
import {
  getLocalTodayKey,
  useTasksStore,
} from '../features/tasks/useTasksStore.ts';
import './zen-cmd.css';

function playChime(): void {
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
    osc.start();
    osc.stop(ctx.currentTime + 0.52);
  } catch {
  }
}

export function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const MODES: Array<{ id: PomodoroMode; label: string }> = [
  { id: 'focus', label: '25p' },
  { id: 'short', label: '5p' },
  { id: 'long', label: '15p' },
];

const AMBIENT_OPTIONS: Array<{ id: AmbientSoundId; label: string }> = [
  { id: 'off', label: 'Tắt' },
  { id: 'rain', label: 'Mưa nhẹ' },
  { id: 'warm', label: 'Sóng ấm' },
];

const RING_RADIUS = 112;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function PomodoroBar() {
  const activeProfile = useAppStore((s) => s.activeProfile);
  const tasks = useTasksStore((s) => s.tasks);

  const mode = usePomodoroStore((s) => s.mode);
  const secondsLeft = usePomodoroStore((s) => s.secondsLeft);
  const isRunning = usePomodoroStore((s) => s.isRunning);
  const isOpen = usePomodoroStore((s) => s.isOpen);
  const isZenOpen = usePomodoroStore((s) => s.isZenOpen);
  const ambientSound = usePomodoroStore((s) => s.ambientSound);
  const activeTaskId = usePomodoroStore((s) => s.activeTaskId);
  const activeTaskTitle = usePomodoroStore((s) => s.activeTaskTitle);
  const startForTask = usePomodoroStore((s) => s.startForTask);
  const toggleRunning = usePomodoroStore((s) => s.toggleRunning);
  const reset = usePomodoroStore((s) => s.reset);
  const switchMode = usePomodoroStore((s) => s.switchMode);
  const tick = usePomodoroStore((s) => s.tick);
  const setOpen = usePomodoroStore((s) => s.setOpen);
  const setZenOpen = usePomodoroStore((s) => s.setZenOpen);
  const setAmbientSound = usePomodoroStore((s) => s.setAmbientSound);
  const clearTask = usePomodoroStore((s) => s.clearTask);

  const todayKey = getLocalTodayKey();
  const zenCloseRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isZenOpen) {
      prevFocusRef.current = document.activeElement as HTMLElement | null;
      window.setTimeout(() => zenCloseRef.current?.focus(), 0);
    } else if (prevFocusRef.current) {
      prevFocusRef.current.focus();
      prevFocusRef.current = null;
    }
  }, [isZenOpen]);
  const todayOpenTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.visibility === activeProfile &&
          t.status !== 'done' &&
          Boolean(t.dueDate && t.dueDate <= todayKey)
      ),
    [tasks, activeProfile, todayKey]
  );

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      const finished = tick();
      if (finished) {
        playChime();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, tick]);

  useEffect(() => {
    document.title = isRunning ? `${formatTimer(secondsLeft)} · Amore` : 'Amore';
  }, [isRunning, secondsLeft]);

  useEffect(() => {
    ambientAudioController.setMode(ambientSound, isRunning || isZenOpen);
  }, [ambientSound, isRunning, isZenOpen]);

  useEffect(() => {
    return () => {
      ambientAudioController.stop();
    };
  }, []);

  useEffect(() => {
    if (!isZenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZenOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZenOpen, setZenOpen]);

  const totalDuration = POMODORO_DURATIONS[mode];
  const progress = Math.max(0, Math.min(1, 1 - secondsLeft / totalDuration));
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <>
      <AnimatePresence>
        {(isOpen || isRunning) && !isZenOpen && (
          <motion.aside
            className="pomo-floating"
            aria-label="Bộ đếm Pomodoro"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="pomo-top">
              <div className="pomo-title-row">
                <Timer size={14} className="pomo-accent-icon" />
                <span className="pomo-mode-label">
                  {mode === 'focus'
                    ? 'Tập trung'
                    : mode === 'short'
                      ? 'Nghỉ ngắn'
                      : 'Nghỉ dài'}
                </span>
              </div>
              <div className="pomo-mode-pills">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={mode === m.id ? 'is-active' : ''}
                    onClick={() => switchMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => setZenOpen(true)}
                title="Mở chế độ tập trung Zen"
                aria-label="Mở chế độ tập trung Zen"
              >
                <Maximize2 size={13} />
              </button>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => setOpen(false)}
                title="Ẩn thanh Pomodoro"
              >
                <X size={14} />
              </button>
            </div>

            {activeTaskTitle && (
              <div className="pomo-task-row">
                <span className="pomo-task-name" title={activeTaskTitle}>
                  {activeTaskTitle}
                </span>
                <button
                  type="button"
                  className="icon-btn-sm"
                  onClick={clearTask}
                  title="Bỏ gắn việc"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            <div className="pomo-controls">
              <span className="pomo-clock">{formatTimer(secondsLeft)}</span>
              <div className="pomo-btns">
                <button
                  type="button"
                  className="hub-btn is-primary pomo-play-btn"
                  onClick={toggleRunning}
                  aria-label={isRunning ? 'Tạm dừng' : 'Bắt đầu'}
                >
                  {isRunning ? <Pause size={14} /> : <Play size={14} />}
                  <span>{isRunning ? 'Dừng' : 'Chạy'}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={reset}
                  title="Đặt lại"
                  aria-label="Đặt lại bộ đếm"
                >
                  <RotateCcw size={15} />
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isZenOpen && (
          <motion.div
            className="zen-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Chế độ tập trung Zen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            <button
              ref={zenCloseRef}
              type="button"
              className="zen-close-btn"
              onClick={() => setZenOpen(false)}
              aria-label="Thu nhỏ Zen"
            >
              <Minimize2 size={16} />
              <span>Thu nhỏ</span>
            </button>

            <motion.div
              className="zen-stage"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            >
              <span
                className={`vis-toggle-pill ${
                  activeProfile === 'private' ? 'is-private' : 'is-shared'
                }`}
              >
                {getProfileName(activeProfile)}
              </span>

              <div className="zen-mode-pills">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={mode === m.id}
                    className={mode === m.id ? 'is-active' : ''}
                    onClick={() => switchMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="zen-ring-wrap">
                <svg className="zen-ring-svg" viewBox="0 0 260 260" aria-hidden="true">
                  <circle
                    className="zen-ring-track"
                    cx="130"
                    cy="130"
                    r={RING_RADIUS}
                  />
                  <circle
                    className="zen-ring-progress"
                    cx="130"
                    cy="130"
                    r={RING_RADIUS}
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="zen-clock">{formatTimer(secondsLeft)}</div>
              </div>

              <div className="zen-task-picker">
                {activeTaskTitle ? (
                  <div className="zen-active-task">
                    <span>{activeTaskTitle}</span>
                    <button
                      type="button"
                      className="icon-btn-sm"
                      onClick={clearTask}
                      title="Đổi việc"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <select
                    className="zen-task-select"
                    aria-label="Chọn việc tập trung"
                    value={activeTaskId ?? ''}
                    onChange={(e) => {
                      const picked = todayOpenTasks.find(
                        (t) => t.id === e.target.value
                      );
                      if (picked) {
                        startForTask(picked.id, picked.title);
                      }
                    }}
                  >
                    <option value="">Chọn việc hôm nay để tập trung...</option>
                    {todayOpenTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="zen-actions">
                <button
                  type="button"
                  className="hub-btn is-primary zen-play-btn"
                  onClick={toggleRunning}
                >
                  {isRunning ? <Pause size={18} /> : <Play size={18} />}
                  <span>{isRunning ? 'Tạm dừng' : 'Chạy'}</span>
                </button>
                <button
                  type="button"
                  className="hub-btn"
                  onClick={reset}
                  title="Đặt lại"
                >
                  <RotateCcw size={16} />
                  <span>Đặt lại</span>
                </button>
              </div>

              <div className="zen-ambient-bar" role="group" aria-label="Âm thanh nền">
                <Volume2 size={14} className="zen-ambient-icon" />
                {AMBIENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={ambientSound === opt.id}
                    className={ambientSound === opt.id ? 'is-active' : ''}
                    onClick={() => setAmbientSound(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
