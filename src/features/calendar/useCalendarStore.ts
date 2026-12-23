import { create } from 'zustand';
import {
  hubDb,
  type EventColor,
  type HubCalendarEventRecord,
  type HubTaskRecord,
} from '../../shared/db/hubDb.ts';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { supabase } from '../../shared/auth/supabaseClient.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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

async function syncEventUpsert(evt: HubCalendarEventRecord): Promise<void> {
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) return;
    await supabase.from('calendar_events').upsert({
      id: evt.id,
      owner_id: evt.ownerId === 'local-user' ? data.session.user.id : evt.ownerId,
      visibility: evt.visibility,
      task_id: evt.taskId ?? null,
      title: evt.title,
      description: evt.description ?? null,
      starts_at: `${evt.dateKey}T${evt.allDay ? '00:00' : evt.startTime}:00+07:00`,
      ends_at: `${evt.dateKey}T${evt.allDay ? '23:59' : evt.endTime}:00+07:00`,
      all_day: evt.allDay,
      color: evt.color,
      updated_at: evt.updatedAt,
    });
  } catch {
    // Offline-first
  }
}

async function syncEventDelete(id: string): Promise<void> {
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) return;
    await supabase
      .from('calendar_events')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
  } catch {
    // Ignore offline error
  }
}

function sortEvents(list: HubCalendarEventRecord[]): HubCalendarEventRecord[] {
  return [...list].sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return a.startTime.localeCompare(b.startTime);
  });
}

export interface NewEventInput {
  title: string;
  description?: string;
  dateKey: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  color?: EventColor;
  visibility?: VisibilityMode;
  taskId?: string;
}

interface CalendarState {
  events: HubCalendarEventRecord[];
  isHydrated: boolean;

  hydrate: () => Promise<void>;
  addEvent: (input: NewEventInput) => Promise<HubCalendarEventRecord>;
  updateEvent: (
    id: string,
    patch: Partial<Omit<HubCalendarEventRecord, 'id'>>
  ) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  scheduleTaskOnCalendar: (
    task: HubTaskRecord,
    dateKey: string,
    startTime: string,
    endTime: string
  ) => Promise<HubCalendarEventRecord>;
}

export const useCalendarStore = create<CalendarState>()((set, get) => ({
  events: [],
  isHydrated: false,

  hydrate: async () => {
    const local = await hubDb.events.toArray().catch(() => []);
    set({ events: sortEvents(local), isHydrated: true });
  },

  addEvent: async (input) => {
    const now = new Date().toISOString();
    const ownerId = await getCurrentOwnerId();
    const visibility =
      input.visibility ?? useAppStore.getState().defaultVisibility;

    const record: HubCalendarEventRecord = {
      id: makeUuid(),
      ownerId,
      visibility,
      taskId: input.taskId,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      dateKey: input.dateKey,
      startTime: input.startTime || '09:00',
      endTime: input.endTime || '10:00',
      allDay: Boolean(input.allDay),
      color: input.color ?? 'rose',
      createdAt: now,
      updatedAt: now,
    };

    await hubDb.events.put(record);
    set((s) => ({ events: sortEvents([...s.events, record]) }));
    void syncEventUpsert(record);
    return record;
  },

  updateEvent: async (id, patch) => {
    const existing = get().events.find((e) => e.id === id);
    if (!existing) return;
    const updated: HubCalendarEventRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await hubDb.events.put(updated);
    set((s) => ({
      events: sortEvents(s.events.map((e) => (e.id === id ? updated : e))),
    }));
    void syncEventUpsert(updated);
  },

  deleteEvent: async (id) => {
    await hubDb.events.delete(id);
    set((s) => ({ events: s.events.filter((e) => e.id !== id) }));
    void syncEventDelete(id);
  },

  scheduleTaskOnCalendar: async (task, dateKey, startTime, endTime) => {
    return get().addEvent({
      title: task.title,
      description: task.notes,
      dateKey,
      startTime,
      endTime,
      allDay: false,
      color: task.priority === 'urgent' || task.priority === 'high' ? 'amber' : 'blue',
      visibility: task.visibility,
      taskId: task.id,
    });
  },
}));
