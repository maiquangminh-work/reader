import { create } from 'zustand';
import { addDays, format } from 'date-fns';
import {
  hubDb,
  type HubTaskRecord,
  type TaskPriority,
  type TaskStatus,
} from '../../shared/db/hubDb.ts';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { supabase } from '../../shared/auth/supabaseClient.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';

export function getLocalTodayKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export interface NewTaskInput {
  title: string;
  notes?: string;
  priority?: TaskPriority;
  dueDate?: string;
  visibility?: VisibilityMode;
  tags?: string[];
  sourceDocId?: string;
  sourceDocName?: string;
}

interface RemoteTaskRow {
  id: string;
  owner_id: string;
  visibility: VisibilityMode;
  title: string;
  notes: string | null;
  status: string;
  priority: TaskPriority;
  due_at: string | null;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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

async function syncUpsertRemote(task: HubTaskRecord): Promise<void> {
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) return;
    await supabase.from('tasks').upsert({
      id: task.id,
      owner_id: task.ownerId === 'local-user' ? data.session.user.id : task.ownerId,
      visibility: task.visibility,
      title: task.title,
      notes: task.notes ?? null,
      status: task.status,
      priority: task.priority,
      due_at: task.dueDate ? `${task.dueDate}T12:00:00+07:00` : null,
      tags: task.tags,
      updated_at: task.updatedAt,
    });
  } catch {
    // Offline-first: keep local task intact
  }
}

async function syncSoftDeleteRemote(taskId: string): Promise<void> {
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) return;
    await supabase
      .from('tasks')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', taskId);
  } catch {
    // Ignore offline delete failure
  }
}

function mapRemoteRowToTask(row: RemoteTaskRow, existing?: HubTaskRecord): HubTaskRecord {
  const status: TaskStatus =
    row.status === 'done'
      ? 'done'
      : row.status === 'inbox'
        ? 'inbox'
        : 'todo';
  return {
    id: row.id,
    ownerId: row.owner_id,
    visibility: row.visibility === 'private' ? 'private' : 'shared',
    title: row.title,
    notes: row.notes ?? undefined,
    status,
    priority: row.priority ?? 'medium',
    dueDate: row.due_at ? row.due_at.slice(0, 10) : undefined,
    tags: Array.isArray(row.tags) ? row.tags : [],
    subtasks: existing?.subtasks ?? [],
    sourceDocId: existing?.sourceDocId,
    sourceDocName: existing?.sourceDocName,
    sortOrder: existing?.sortOrder,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: status === 'done' ? existing?.completedAt ?? row.updated_at : undefined,
  };
}

function sortTasks(list: HubTaskRecord[]): HubTaskRecord[] {
  const prioWeight: Record<TaskPriority, number> = {
    urgent: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  return [...list].sort((a, b) => {
    if ((a.status === 'done') !== (b.status === 'done')) {
      return a.status === 'done' ? 1 : -1;
    }
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (Boolean(a.dueDate) !== Boolean(b.dueDate)) {
      return a.dueDate ? -1 : 1;
    }
    if (a.sortOrder !== undefined && b.sortOrder !== undefined && a.sortOrder !== b.sortOrder) {
      return a.sortOrder - b.sortOrder;
    }
    if ((a.sortOrder !== undefined) !== (b.sortOrder !== undefined)) {
      return a.sortOrder !== undefined ? -1 : 1;
    }
    if (prioWeight[a.priority] !== prioWeight[b.priority]) {
      return prioWeight[a.priority] - prioWeight[b.priority];
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

interface TasksState {
  tasks: HubTaskRecord[];
  isHydrated: boolean;
  isSyncing: boolean;

  hydrate: () => Promise<void>;
  addTask: (input: NewTaskInput) => Promise<HubTaskRecord>;
  updateTask: (id: string, patch: Partial<Omit<HubTaskRecord, 'id'>>) => Promise<void>;
  toggleTaskDone: (id: string) => Promise<void>;
  toggleTaskVisibility: (id: string) => Promise<void>;
  reorderTasks: (draggedId: string, targetId: string) => Promise<void>;
  sendTaskToPartner: (id: string) => Promise<VisibilityMode | null>;
  deferTaskToTomorrow: (id: string) => Promise<string | null>;
  deleteTask: (id: string) => Promise<void>;
  addSubtask: (taskId: string, title: string) => Promise<void>;
  toggleSubtask: (taskId: string, subId: string) => Promise<void>;
  deleteSubtask: (taskId: string, subId: string) => Promise<void>;
}

export const useTasksStore = create<TasksState>()((set, get) => ({
  tasks: [],
  isHydrated: false,
  isSyncing: false,

  hydrate: async () => {
    const localTasks = await hubDb.tasks.toArray().catch(() => []);
    set({ tasks: sortTasks(localTasks), isHydrated: true });

    if (!supabase) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session?.user) return;
      set({ isSyncing: true });
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .is('deleted_at', null);

      if (error || !Array.isArray(data)) return;

      const byId = new Map<string, HubTaskRecord>();
      for (const local of localTasks) {
        byId.set(local.id, local);
      }
      for (const row of data as RemoteTaskRow[]) {
        const existing = byId.get(row.id);
        if (!existing || row.updated_at >= existing.updatedAt) {
          byId.set(row.id, mapRemoteRowToTask(row, existing));
        }
      }
      const merged = sortTasks(Array.from(byId.values()));
      await hubDb.tasks.bulkPut(merged);
      set({ tasks: merged });
    } finally {
      set({ isSyncing: false });
    }
  },

  addTask: async (input) => {
    const cleanTitle = input.title.trim();
    const now = new Date().toISOString();
    const ownerId = await getCurrentOwnerId();
    const visibility =
      input.visibility ?? useAppStore.getState().defaultVisibility;
    const dueDate = input.dueDate?.trim() || undefined;

    const record: HubTaskRecord = {
      id: makeUuid(),
      ownerId,
      visibility,
      title: cleanTitle,
      notes: input.notes?.trim() || undefined,
      status: dueDate ? 'todo' : 'inbox',
      priority: input.priority ?? 'medium',
      dueDate,
      tags: input.tags ?? [],
      subtasks: [],
      sourceDocId: input.sourceDocId,
      sourceDocName: input.sourceDocName,
      createdAt: now,
      updatedAt: now,
    };

    await hubDb.tasks.put(record);
    set((s) => ({ tasks: sortTasks([record, ...s.tasks]) }));
    void syncUpsertRemote(record);
    return record;
  },

  updateTask: async (id, patch) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return;

    const nextDue =
      'dueDate' in patch ? patch.dueDate?.trim() || undefined : existing.dueDate;
    let nextStatus = patch.status ?? existing.status;
    if (nextStatus !== 'done') {
      nextStatus = nextDue ? 'todo' : 'inbox';
    }

    const updated: HubTaskRecord = {
      ...existing,
      ...patch,
      dueDate: nextDue,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };

    await hubDb.tasks.put(updated);
    set((s) => ({
      tasks: sortTasks(s.tasks.map((t) => (t.id === id ? updated : t))),
    }));
    void syncUpsertRemote(updated);
  },

  toggleTaskDone: async (id) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return;
    const isNowDone = existing.status !== 'done';
    const now = new Date().toISOString();
    const updated: HubTaskRecord = {
      ...existing,
      status: isNowDone ? 'done' : existing.dueDate ? 'todo' : 'inbox',
      completedAt: isNowDone ? now : undefined,
      updatedAt: now,
    };
    await hubDb.tasks.put(updated);
    set((s) => ({
      tasks: sortTasks(s.tasks.map((t) => (t.id === id ? updated : t))),
    }));
    void syncUpsertRemote(updated);
  },

  toggleTaskVisibility: async (id) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return;
    await get().updateTask(id, {
      visibility: existing.visibility === 'shared' ? 'private' : 'shared',
    });
  },

  reorderTasks: async (draggedId, targetId) => {
    if (draggedId === targetId) return;
    const allTasks = get().tasks;
    const dragged = allTasks.find((t) => t.id === draggedId);
    if (!dragged || dragged.status === 'done') return;

    const group = allTasks.filter(
      (t) => t.visibility === dragged.visibility && t.status !== 'done'
    );
    const fromIdx = group.findIndex((t) => t.id === draggedId);
    const toIdx = group.findIndex((t) => t.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const reordered = [...group];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const now = new Date().toISOString();
    const updatedGroup = reordered.map((task, idx) => ({
      ...task,
      sortOrder: idx,
      updatedAt: now,
    }));

    const byId = new Map<string, HubTaskRecord>();
    for (const item of updatedGroup) {
      byId.set(item.id, item);
    }

    await hubDb.tasks.bulkPut(updatedGroup);
    set((s) => ({
      tasks: sortTasks(s.tasks.map((t) => byId.get(t.id) ?? t)),
    }));
  },

  sendTaskToPartner: async (id) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return null;
    const nextVisibility: VisibilityMode =
      existing.visibility === 'shared' ? 'private' : 'shared';
    await get().updateTask(id, { visibility: nextVisibility });
    return nextVisibility;
  },

  deferTaskToTomorrow: async (id) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return null;
    const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
    await get().updateTask(id, { dueDate: tomorrow, status: 'todo' });
    return tomorrow;
  },

  deleteTask: async (id) => {
    await hubDb.tasks.delete(id);
    set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
    void syncSoftDeleteRemote(id);
  },

  addSubtask: async (taskId, title) => {
    const clean = title.trim();
    if (!clean) return;
    const existing = get().tasks.find((t) => t.id === taskId);
    if (!existing) return;
    await get().updateTask(taskId, {
      subtasks: [
        ...existing.subtasks,
        { id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: clean, done: false },
      ],
    });
  },

  toggleSubtask: async (taskId, subId) => {
    const existing = get().tasks.find((t) => t.id === taskId);
    if (!existing) return;
    await get().updateTask(taskId, {
      subtasks: existing.subtasks.map((sub) =>
        sub.id === subId ? { ...sub, done: !sub.done } : sub
      ),
    });
  },

  deleteSubtask: async (taskId, subId) => {
    const existing = get().tasks.find((t) => t.id === taskId);
    if (!existing) return;
    await get().updateTask(taskId, {
      subtasks: existing.subtasks.filter((sub) => sub.id !== subId),
    });
  },
}));
