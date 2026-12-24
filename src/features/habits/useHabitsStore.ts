import { create } from 'zustand';
import { format, subDays } from 'date-fns';
import {
  hubDb,
  type EventColor,
  type HubHabitLogRecord,
  type HubHabitRecord,
  type HubHealthLogRecord,
} from '../../shared/db/hubDb.ts';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { supabase } from '../../shared/auth/supabaseClient.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `hab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function getCurrentOwnerId(): Promise<string> {
  if (!supabase) return 'local-user';
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? 'local-user';
  } catch {
    return 'local-user';
  }
}

interface HabitsState {
  habits: HubHabitRecord[];
  habitLogs: HubHabitLogRecord[];
  healthLogs: Record<string, HubHealthLogRecord>;
  isHydrated: boolean;

  hydrate: () => Promise<void>;
  addHabit: (
    title: string,
    opts?: { color?: EventColor; visibility?: VisibilityMode; targetPerWeek?: number }
  ) => Promise<void>;
  toggleHabitVisibility: (id: string) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  toggleHabitLog: (habitId: string, dateKey: string) => Promise<void>;
  saveHealthLog: (
    dateKey: string,
    patch: Partial<Omit<HubHealthLogRecord, 'logDate' | 'ownerId' | 'updatedAt'>>
  ) => Promise<void>;
  isCompleted: (habitId: string, dateKey: string) => boolean;
  computeStreak: (habitId: string, todayKey: string) => number;
}

export const useHabitsStore = create<HabitsState>()((set, get) => ({
  habits: [],
  habitLogs: [],
  healthLogs: {},
  isHydrated: false,

  hydrate: async () => {
    const [habits, habitLogs, healthArr] = await Promise.all([
      hubDb.habits.toArray().catch(() => []),
      hubDb.habitLogs.toArray().catch(() => []),
      hubDb.healthLogs.toArray().catch(() => []),
    ]);

    const healthMap: Record<string, HubHealthLogRecord> = {};
    for (const h of healthArr) {
      healthMap[h.logDate] = h;
    }

    set({
      habits: habits.filter((h) => !h.archived),
      habitLogs,
      healthLogs: healthMap,
      isHydrated: true,
    });
  },

  addHabit: async (title, opts) => {
    const clean = title.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    const ownerId = await getCurrentOwnerId();
    const record: HubHabitRecord = {
      id: makeUuid(),
      ownerId,
      visibility: opts?.visibility ?? useAppStore.getState().defaultVisibility,
      title: clean,
      targetPerWeek: opts?.targetPerWeek ?? 7,
      color: opts?.color ?? 'rose',
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    await hubDb.habits.put(record);
    set((s) => ({ habits: [...s.habits, record] }));
  },

  toggleHabitVisibility: async (id) => {
    const existing = get().habits.find((h) => h.id === id);
    if (!existing) return;
    const updated: HubHabitRecord = {
      ...existing,
      visibility: existing.visibility === 'shared' ? 'private' : 'shared',
      updatedAt: new Date().toISOString(),
    };
    await hubDb.habits.put(updated);
    set((s) => ({
      habits: s.habits.map((h) => (h.id === id ? updated : h)),
    }));
  },

  deleteHabit: async (id) => {
    await hubDb.habits.delete(id);
    const logsToDrop = get()
      .habitLogs.filter((l) => l.habitId === id)
      .map((l) => l.id);
    if (logsToDrop.length > 0) {
      await hubDb.habitLogs.bulkDelete(logsToDrop);
    }
    set((s) => ({
      habits: s.habits.filter((h) => h.id !== id),
      habitLogs: s.habitLogs.filter((l) => l.habitId !== id),
    }));
  },

  toggleHabitLog: async (habitId, dateKey) => {
    const key = `${habitId}:${dateKey}`;
    const existing = get().habitLogs.find((l) => l.id === key);
    const ownerId = await getCurrentOwnerId();
    const habit = get().habits.find((h) => h.id === habitId);
    const record: HubHabitLogRecord = {
      id: key,
      habitId,
      ownerId,
      visibility: habit?.visibility ?? useAppStore.getState().defaultVisibility,
      logDate: dateKey,
      completed: !(existing?.completed ?? false),
      updatedAt: new Date().toISOString(),
    };
    await hubDb.habitLogs.put(record);
    set((s) => {
      const rest = s.habitLogs.filter((l) => l.id !== key);
      return { habitLogs: [...rest, record] };
    });
  },

  saveHealthLog: async (dateKey, patch) => {
    const ownerId = await getCurrentOwnerId();
    const existing = get().healthLogs[dateKey];
    const updated: HubHealthLogRecord = {
      logDate: dateKey,
      ownerId: existing?.ownerId ?? ownerId,
      visibility: patch.visibility ?? existing?.visibility ?? 'private',
      waterMl: patch.waterMl ?? existing?.waterMl,
      sleepHours: patch.sleepHours ?? existing?.sleepHours,
      workoutMinutes: patch.workoutMinutes ?? existing?.workoutMinutes,
      weightKg: patch.weightKg ?? existing?.weightKg,
      mood: patch.mood ?? existing?.mood,
      note: patch.note ?? existing?.note,
      updatedAt: new Date().toISOString(),
    };
    await hubDb.healthLogs.put(updated);
    set((s) => ({
      healthLogs: { ...s.healthLogs, [dateKey]: updated },
    }));
    if (patch.mood !== undefined) {
      useAppStore
        .getState()
        .setCoupleMood(useAppStore.getState().activeProfile, dateKey, patch.mood);
    }
  },

  isCompleted: (habitId, dateKey) => {
    const hit = get().habitLogs.find(
      (l) => l.habitId === habitId && l.logDate === dateKey
    );
    return Boolean(hit?.completed);
  },

  computeStreak: (habitId, todayKey) => {
    const doneDates = new Set(
      get()
        .habitLogs.filter((l) => l.habitId === habitId && l.completed)
        .map((l) => l.logDate)
    );
    let streak = 0;
    const base = new Date(`${todayKey}T12:00:00`);
    for (let i = 0; i < 365; i++) {
      const dKey = format(subDays(base, i), 'yyyy-MM-dd');
      if (doneDates.has(dKey)) {
        streak += 1;
      } else if (i === 0) {
        // Still allow counting yesterday's streak before today is ticked
        continue;
      } else {
        break;
      }
    }
    return streak;
  },
}));
