import Dexie, { type EntityTable } from 'dexie';
import type { VisibilityMode } from '../config/appConfig.ts';
import { useAppStore, type AppTheme } from '../store/useAppStore.ts';
import { useReaderStore } from '../../store/useReaderStore.ts';
import type { BlockFrameMark, InlineTextMark } from '../../types/document.ts';

export interface HubSyncMetaRecord {
  key: string;
  value: string;
  updatedAt: string;
}

export interface TaskSubItem {
  id: string;
  title: string;
  done: boolean;
}

export type TaskStatus = 'inbox' | 'todo' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface HubTaskRecord {
  id: string;
  ownerId: string;
  visibility: VisibilityMode;
  title: string;
  notes?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string; // Local YYYY-MM-DD
  sortOrder?: number;
  tags: string[];
  subtasks: TaskSubItem[];
  sourceDocId?: string;
  sourceDocName?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export type EventColor = 'rose' | 'blue' | 'green' | 'amber';

export interface HubCalendarEventRecord {
  id: string;
  ownerId: string;
  visibility: VisibilityMode;
  taskId?: string;
  title: string;
  description?: string;
  dateKey: string; // Local YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  allDay: boolean;
  color: EventColor;
  createdAt: string;
  updatedAt: string;
}

export interface HubHabitRecord {
  id: string;
  ownerId: string;
  visibility: VisibilityMode;
  title: string;
  targetPerWeek: number;
  color: EventColor;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HubHabitLogRecord {
  id: string; // `${habitId}:${logDate}`
  habitId: string;
  ownerId: string;
  visibility: VisibilityMode;
  logDate: string; // Local YYYY-MM-DD
  completed: boolean;
  updatedAt: string;
}

export interface HubHealthLogRecord {
  logDate: string; // PK Local YYYY-MM-DD
  ownerId: string;
  visibility: VisibilityMode;
  waterMl?: number;
  sleepHours?: number;
  workoutMinutes?: number;
  weightKg?: number;
  mood?: 1 | 2 | 3 | 4 | 5;
  note?: string;
  updatedAt: string;
}

export interface AiTrainingExample {
  id: string;
  input: string;
  output: string;
  source: 'manual' | 'feedback-good' | 'feedback-fix';
  createdAt: string;
}

export interface HubAiModelRecord {
  id: string;
  ownerId: string;
  visibility: VisibilityMode;
  name: string;
  description: string;
  systemPrompt: string;
  knowledge: string;
  examples: AiTrainingExample[];
  createdAt: string;
  updatedAt: string;
}

export interface HubVoiceSampleRecord {
  id: string;
  ownerId: string;
  visibility: VisibilityMode;
  modelId: string;
  transcript: string;
  label: string;
  engine?: string;
  audioBlob?: Blob;
  mimeType?: string;
  createdAt: string;
}

class PersonalHubDatabase extends Dexie {
  syncMeta!: EntityTable<HubSyncMetaRecord, 'key'>;
  tasks!: EntityTable<HubTaskRecord, 'id'>;
  events!: EntityTable<HubCalendarEventRecord, 'id'>;
  habits!: EntityTable<HubHabitRecord, 'id'>;
  habitLogs!: EntityTable<HubHabitLogRecord, 'id'>;
  healthLogs!: EntityTable<HubHealthLogRecord, 'logDate'>;
  aiModels!: EntityTable<HubAiModelRecord, 'id'>;
  voiceSamples!: EntityTable<HubVoiceSampleRecord, 'id'>;

  constructor() {
    super('personal-hub-db');
    this.version(1).stores({
      syncMeta: 'key, updatedAt',
      tasks: 'id, ownerId, visibility, status, dueAt, updatedAt',
    });
    this.version(2)
      .stores({
        syncMeta: 'key, updatedAt',
        tasks: 'id, ownerId, visibility, status, dueDate, updatedAt',
      })
      .upgrade((tx) => {
        return tx
          .table('tasks')
          .toCollection()
          .modify((row: Record<string, unknown>) => {
            if (!Array.isArray(row.tags)) row.tags = [];
            if (!Array.isArray(row.subtasks)) row.subtasks = [];
            if (!row.createdAt) {
              row.createdAt = (row.updatedAt as string) || new Date().toISOString();
            }
            if (typeof row.dueAt === 'string' && !row.dueDate) {
              row.dueDate = row.dueAt.slice(0, 10);
            }
            if (row.status === 'in_progress') {
              row.status = 'todo';
            }
          });
      });
    this.version(3).stores({
      syncMeta: 'key, updatedAt',
      tasks: 'id, ownerId, visibility, status, dueDate, updatedAt',
      events: 'id, ownerId, visibility, dateKey, taskId, updatedAt',
      habits: 'id, ownerId, visibility, archived, updatedAt',
      habitLogs: 'id, habitId, ownerId, logDate, updatedAt',
      healthLogs: 'logDate, ownerId, visibility, updatedAt',
    });
    this.version(4).stores({
      syncMeta: 'key, updatedAt',
      tasks: 'id, ownerId, visibility, status, dueDate, updatedAt',
      events: 'id, ownerId, visibility, dateKey, taskId, updatedAt',
      habits: 'id, ownerId, visibility, archived, updatedAt',
      habitLogs: 'id, habitId, ownerId, logDate, updatedAt',
      healthLogs: 'logDate, ownerId, visibility, updatedAt',
      aiModels: 'id, ownerId, visibility, updatedAt',
      voiceSamples: 'id, ownerId, visibility, modelId, label, createdAt',
    });
  }
}

export const hubDb = new PersonalHubDatabase();

export interface WorkspaceBackupPayload {
  version: 1;
  exportedAt: string;
  preferences: {
    theme: AppTheme;
    defaultVisibility: VisibilityMode;
    enabledModules: Record<string, boolean>;
    privacyMask: boolean;
  };
  reader: {
    frameMarks: BlockFrameMark[];
    inlineMarks: InlineTextMark[];
  };
  tasks: HubTaskRecord[];
  events?: HubCalendarEventRecord[];
  habits?: HubHabitRecord[];
  habitLogs?: HubHabitLogRecord[];
  healthLogs?: HubHealthLogRecord[];
  aiModels?: HubAiModelRecord[];
}

export async function exportWorkspaceBackup(): Promise<void> {
  const appState = useAppStore.getState();
  const readerState = useReaderStore.getState();
  const [tasks, events, habits, habitLogs, healthLogs, aiModels] = await Promise.all([
    hubDb.tasks.toArray().catch(() => []),
    hubDb.events.toArray().catch(() => []),
    hubDb.habits.toArray().catch(() => []),
    hubDb.habitLogs.toArray().catch(() => []),
    hubDb.healthLogs.toArray().catch(() => []),
    hubDb.aiModels.toArray().catch(() => []),
  ]);

  const payload: WorkspaceBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    preferences: {
      theme: appState.theme,
      defaultVisibility: appState.defaultVisibility,
      enabledModules: { ...appState.enabledModules },
      privacyMask: appState.privacyMask,
    },
    reader: {
      frameMarks: readerState.frameMarks,
      inlineMarks: readerState.inlineMarks,
    },
    tasks,
    events,
    habits,
    habitLogs,
    healthLogs,
    aiModels,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `amore-backup-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importWorkspaceBackup(file: File): Promise<{
  frameCount: number;
  inlineCount: number;
  taskCount: number;
}> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<WorkspaceBackupPayload>;

  if (parsed.version !== 1 || !parsed.preferences || !parsed.reader) {
    throw new Error('File sao lưu không đúng định dạng Home Backup v1.');
  }

  useAppStore.getState().replacePreferences({
    theme: parsed.preferences.theme,
    defaultVisibility: parsed.preferences.defaultVisibility,
    enabledModules: parsed.preferences.enabledModules,
    privacyMask: parsed.preferences.privacyMask,
  });

  const frames = Array.isArray(parsed.reader.frameMarks)
    ? parsed.reader.frameMarks
    : [];
  const inlines = Array.isArray(parsed.reader.inlineMarks)
    ? parsed.reader.inlineMarks
    : [];

  useReaderStore.setState({
    frameMarks: frames,
    inlineMarks: inlines,
  });

  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  if (tasks.length > 0) await hubDb.tasks.bulkPut(tasks);
  if (Array.isArray(parsed.events) && parsed.events.length > 0) {
    await hubDb.events.bulkPut(parsed.events);
  }
  if (Array.isArray(parsed.habits) && parsed.habits.length > 0) {
    await hubDb.habits.bulkPut(parsed.habits);
  }
  if (Array.isArray(parsed.habitLogs) && parsed.habitLogs.length > 0) {
    await hubDb.habitLogs.bulkPut(parsed.habitLogs);
  }
  if (Array.isArray(parsed.healthLogs) && parsed.healthLogs.length > 0) {
    await hubDb.healthLogs.bulkPut(parsed.healthLogs);
  }
  if (Array.isArray(parsed.aiModels) && parsed.aiModels.length > 0) {
    await hubDb.aiModels.bulkPut(parsed.aiModels);
  }

  return {
    frameCount: frames.length,
    inlineCount: inlines.length,
    taskCount: tasks.length,
  };
}
