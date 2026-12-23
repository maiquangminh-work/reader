import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { format } from 'date-fns';

export type PomodoroMode = 'focus' | 'short' | 'long';

export const POMODORO_DURATIONS: Record<PomodoroMode, number> = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

function todayKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

interface PomodoroState {
  mode: PomodoroMode;
  secondsLeft: number;
  isRunning: boolean;
  isOpen: boolean;
  activeTaskId: string | null;
  activeTaskTitle: string | null;
  completedToday: number;
  lastDateKey: string;

  startForTask: (taskId: string, title: string) => void;
  toggleRunning: () => void;
  reset: () => void;
  switchMode: (mode: PomodoroMode) => void;
  tick: () => boolean; // returns true when timer hit 0
  setOpen: (open: boolean) => void;
  clearTask: () => void;
}

export const usePomodoroStore = create<PomodoroState>()(
  persist(
    (set, get) => ({
      mode: 'focus',
      secondsLeft: POMODORO_DURATIONS.focus,
      isRunning: false,
      isOpen: false,
      activeTaskId: null,
      activeTaskTitle: null,
      completedToday: 0,
      lastDateKey: todayKey(),

      startForTask: (taskId, title) =>
        set({
          mode: 'focus',
          secondsLeft: POMODORO_DURATIONS.focus,
          isRunning: true,
          isOpen: true,
          activeTaskId: taskId,
          activeTaskTitle: title,
        }),

      toggleRunning: () =>
        set((s) => ({
          isRunning: !s.isRunning,
          isOpen: true,
        })),

      reset: () =>
        set((s) => ({
          secondsLeft: POMODORO_DURATIONS[s.mode],
          isRunning: false,
        })),

      switchMode: (mode) =>
        set({
          mode,
          secondsLeft: POMODORO_DURATIONS[mode],
          isRunning: false,
          isOpen: true,
        }),

      tick: () => {
        const state = get();
        if (!state.isRunning) return false;
        if (state.secondsLeft > 1) {
          set({ secondsLeft: state.secondsLeft - 1 });
          return false;
        }

        const nowKey = todayKey();
        const prevCount = state.lastDateKey === nowKey ? state.completedToday : 0;

        if (state.mode === 'focus') {
          set({
            isRunning: false,
            mode: 'short',
            secondsLeft: POMODORO_DURATIONS.short,
            completedToday: prevCount + 1,
            lastDateKey: nowKey,
          });
        } else {
          set({
            isRunning: false,
            mode: 'focus',
            secondsLeft: POMODORO_DURATIONS.focus,
            lastDateKey: nowKey,
          });
        }
        return true;
      },

      setOpen: (isOpen) => set({ isOpen }),
      clearTask: () => set({ activeTaskId: null, activeTaskTitle: null }),
    }),
    {
      name: 'personal-hub-pomodoro-v1',
      partialize: (s) => ({
        completedToday: s.completedToday,
        lastDateKey: s.lastDateKey,
      }),
    }
  )
);
