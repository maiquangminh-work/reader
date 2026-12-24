import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { format } from 'date-fns';
import type { VisibilityMode } from '../config/appConfig.ts';
import { useAppStore } from './useAppStore.ts';

export type PomodoroMode = 'focus' | 'short' | 'long';
export type AmbientSoundId = 'off' | 'rain' | 'warm';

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
  isZenOpen: boolean;
  ownerProfile: VisibilityMode | null;
  ambientSound: AmbientSoundId;
  activeTaskId: string | null;
  activeTaskTitle: string | null;
  completedToday: number;
  lastDateKey: string;

  startForTask: (taskId: string, title: string) => void;
  toggleRunning: () => void;
  reset: () => void;
  switchMode: (mode: PomodoroMode) => void;
  tick: () => boolean;
  setOpen: (open: boolean) => void;
  setZenOpen: (open: boolean) => void;
  setAmbientSound: (sound: AmbientSoundId) => void;
  clearTask: () => void;
}

export const usePomodoroStore = create<PomodoroState>()(
  persist(
    (set, get) => ({
      mode: 'focus',
      secondsLeft: POMODORO_DURATIONS.focus,
      isRunning: false,
      isOpen: false,
      isZenOpen: false,
      ownerProfile: null,
      ambientSound: 'off',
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
          ownerProfile: useAppStore.getState().activeProfile,
          activeTaskId: taskId,
          activeTaskTitle: title,
        }),

      toggleRunning: () =>
        set((s) => {
          const nextRunning = !s.isRunning;
          return {
            isRunning: nextRunning,
            isOpen: true,
            ownerProfile: nextRunning
              ? useAppStore.getState().activeProfile
              : s.ownerProfile,
          };
        }),

      reset: () =>
        set((s) => ({
          secondsLeft: POMODORO_DURATIONS[s.mode],
          isRunning: false,
          ownerProfile: null,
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
      setZenOpen: (isZenOpen) => set({ isZenOpen }),
      setAmbientSound: (ambientSound) => set({ ambientSound }),
      clearTask: () => set({ activeTaskId: null, activeTaskTitle: null }),
    }),
    {
      name: 'personal-hub-pomodoro-v1',
      partialize: (s) => ({
        completedToday: s.completedToday,
        lastDateKey: s.lastDateKey,
        ambientSound: s.ambientSound,
      }),
    }
  )
);
