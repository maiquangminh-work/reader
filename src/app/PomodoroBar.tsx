import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import {
  usePomodoroStore,
  type PomodoroMode,
} from '../shared/store/usePomodoroStore.ts';

function playChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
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
    osc.start();
    osc.stop(ctx.currentTime + 0.52);
  } catch {
    // Ignore audio autoplay blocks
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

export function PomodoroBar() {
  const mode = usePomodoroStore((s) => s.mode);
  const secondsLeft = usePomodoroStore((s) => s.secondsLeft);
  const isRunning = usePomodoroStore((s) => s.isRunning);
  const isOpen = usePomodoroStore((s) => s.isOpen);
  const activeTaskTitle = usePomodoroStore((s) => s.activeTaskTitle);
  const toggleRunning = usePomodoroStore((s) => s.toggleRunning);
  const reset = usePomodoroStore((s) => s.reset);
  const switchMode = usePomodoroStore((s) => s.switchMode);
  const tick = usePomodoroStore((s) => s.tick);
  const setOpen = usePomodoroStore((s) => s.setOpen);
  const clearTask = usePomodoroStore((s) => s.clearTask);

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
    if (isRunning) {
      document.title = `${formatTimer(secondsLeft)} · Home`;
    } else {
      document.title = 'Home — Không gian cá nhân';
    }
  }, [isRunning, secondsLeft]);

  return (
    <AnimatePresence>
      {(isOpen || isRunning) && (
        <motion.aside
          className="pomo-floating"
          aria-label="Bộ đếm Pomodoro"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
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
              onClick={() => setOpen(false)}
              title="Ẩn thanh Pomodoro (vẫn chạy nền nếu đang đếm)"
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
  );
}
