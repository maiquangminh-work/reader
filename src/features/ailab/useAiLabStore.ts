import { create } from 'zustand';
import {
  hubDb,
  type AiTrainingExample,
  type HubAiModelRecord,
  type HubVoiceSampleRecord,
} from '../../shared/db/hubDb.ts';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildStarterModels(): HubAiModelRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'model-home-voice',
      ownerId: 'local-user',
      visibility: 'shared',
      name: 'Trợ lý Amore',
      description: 'Điều phối công việc, lịch hẹn và hỏi đáp hằng ngày bằng giọng nói.',
      systemPrompt:
        'Bạn là trợ lý cá nhân ấm áp, súc tích của không gian Amore. Trả lời tự nhiên như đang trò chuyện bằng giọng nói, tối đa 2-3 câu ngắn khi ra lệnh tạo việc hoặc xếp lịch.',
      knowledge:
        'Đơn vị tiền tệ mặc định là VND. Múi giờ Asia/Ho_Chi_Minh. Ưu tiên dùng tiếng Việt đời thường, lịch sự.',
      examples: [
        {
          id: 'ex-starter-1',
          input: 'Nhắc tôi tối nay 8 giờ đọc xong chương 2',
          output: 'Mình đã thêm việc đọc xong chương 2 vào danh sách hôm nay nhé.',
          source: 'manual',
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'model-custom-coach',
      ownerId: 'local-user',
      visibility: 'shared',
      name: 'Chuyên gia riêng',
      description: 'Model trống để bạn tự nạp tri thức, quy tắc và ví dụ huấn luyện.',
      systemPrompt:
        'Trả lời đúng trọng tâm theo tri thức và ví dụ đã được huấn luyện. Không suy diễn ngoài phạm vi đã nạp.',
      knowledge: '',
      examples: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

interface AiLabState {
  models: HubAiModelRecord[];
  voiceSamples: HubVoiceSampleRecord[];
  activeModelId: string;
  isHydrated: boolean;

  hydrate: () => Promise<void>;
  setActiveModelId: (id: string) => void;
  addModel: (input: {
    name: string;
    description: string;
    systemPrompt: string;
    knowledge?: string;
    visibility?: VisibilityMode;
  }) => Promise<HubAiModelRecord>;
  updateModel: (
    id: string,
    patch: Partial<Omit<HubAiModelRecord, 'id'>>
  ) => Promise<void>;
  deleteModel: (id: string) => Promise<void>;
  addTrainingExample: (
    modelId: string,
    input: string,
    output: string,
    source: AiTrainingExample['source']
  ) => Promise<void>;
  deleteTrainingExample: (modelId: string, exampleId: string) => Promise<void>;
  addVoiceSample: (input: {
    modelId: string;
    transcript: string;
    label: string;
    engine?: string;
    audioBlob?: Blob;
    mimeType?: string;
  }) => Promise<HubVoiceSampleRecord>;
  updateVoiceSample: (
    id: string,
    patch: Partial<Pick<HubVoiceSampleRecord, 'transcript' | 'label' | 'modelId'>>
  ) => Promise<void>;
  deleteVoiceSample: (id: string) => Promise<void>;
  exportDatasetJsonl: (modelId?: string) => void;
}

export const useAiLabStore = create<AiLabState>()((set, get) => ({
  models: [],
  voiceSamples: [],
  activeModelId: 'model-home-voice',
  isHydrated: false,

  hydrate: async () => {
    let models = await hubDb.aiModels.toArray().catch(() => []);
    if (models.length === 0) {
      models = buildStarterModels();
      await hubDb.aiModels.bulkPut(models).catch(() => undefined);
    }
    const voiceSamples = await hubDb.voiceSamples.toArray().catch(() => []);
    voiceSamples.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const currentActive = get().activeModelId;
    const activeExists = models.some((m) => m.id === currentActive);
    set({
      models,
      voiceSamples,
      activeModelId: activeExists ? currentActive : models[0]?.id ?? 'model-home-voice',
      isHydrated: true,
    });
  },

  setActiveModelId: (activeModelId) => set({ activeModelId }),

  addModel: async (input) => {
    const now = new Date().toISOString();
    const record: HubAiModelRecord = {
      id: makeId('model'),
      ownerId: 'local-user',
      visibility: input.visibility ?? useAppStore.getState().defaultVisibility,
      name: input.name.trim(),
      description: input.description.trim(),
      systemPrompt: input.systemPrompt.trim(),
      knowledge: input.knowledge?.trim() ?? '',
      examples: [],
      createdAt: now,
      updatedAt: now,
    };
    await hubDb.aiModels.put(record);
    set((s) => ({
      models: [...s.models, record],
      activeModelId: record.id,
    }));
    return record;
  },

  updateModel: async (id, patch) => {
    const existing = get().models.find((m) => m.id === id);
    if (!existing) return;
    const updated: HubAiModelRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await hubDb.aiModels.put(updated);
    set((s) => ({
      models: s.models.map((m) => (m.id === id ? updated : m)),
    }));
  },

  deleteModel: async (id) => {
    const remaining = get().models.filter((m) => m.id !== id);
    if (remaining.length === 0) return;
    await hubDb.aiModels.delete(id);
    set((s) => ({
      models: remaining,
      activeModelId:
        s.activeModelId === id ? remaining[0].id : s.activeModelId,
    }));
  },

  addTrainingExample: async (modelId, input, output, source) => {
    const existing = get().models.find((m) => m.id === modelId);
    if (!existing) return;
    const ex: AiTrainingExample = {
      id: makeId('ex'),
      input: input.trim(),
      output: output.trim(),
      source,
      createdAt: new Date().toISOString(),
    };
    await get().updateModel(modelId, {
      examples: [...existing.examples, ex],
    });
  },

  deleteTrainingExample: async (modelId, exampleId) => {
    const existing = get().models.find((m) => m.id === modelId);
    if (!existing) return;
    await get().updateModel(modelId, {
      examples: existing.examples.filter((e) => e.id !== exampleId),
    });
  },

  addVoiceSample: async (input) => {
    const record: HubVoiceSampleRecord = {
      id: makeId('vs'),
      ownerId: 'local-user',
      visibility: useAppStore.getState().defaultVisibility,
      modelId: input.modelId,
      transcript: input.transcript.trim(),
      label: input.label.trim() || 'chat',
      engine: input.engine,
      audioBlob: input.audioBlob,
      mimeType: input.mimeType,
      createdAt: new Date().toISOString(),
    };
    await hubDb.voiceSamples.put(record);
    set((s) => ({ voiceSamples: [record, ...s.voiceSamples] }));
    return record;
  },

  updateVoiceSample: async (id, patch) => {
    const existing = get().voiceSamples.find((v) => v.id === id);
    if (!existing) return;
    const updated: HubVoiceSampleRecord = { ...existing, ...patch };
    await hubDb.voiceSamples.put(updated);
    set((s) => ({
      voiceSamples: s.voiceSamples.map((v) => (v.id === id ? updated : v)),
    }));
  },

  deleteVoiceSample: async (id) => {
    await hubDb.voiceSamples.delete(id);
    set((s) => ({
      voiceSamples: s.voiceSamples.filter((v) => v.id !== id),
    }));
  },

  exportDatasetJsonl: (modelId) => {
    const { models, voiceSamples } = get();
    const targetModels = modelId ? models.filter((m) => m.id === modelId) : models;
    const lines: string[] = [];

    for (const m of targetModels) {
      for (const ex of m.examples) {
        lines.push(
          JSON.stringify({
            type: 'chat_example',
            model: m.name,
            messages: [
              { role: 'system', content: m.systemPrompt },
              { role: 'user', content: ex.input },
              { role: 'assistant', content: ex.output },
            ],
            source: ex.source,
          })
        );
      }
    }

    const targetSamples = modelId
      ? voiceSamples.filter((v) => v.modelId === modelId)
      : voiceSamples;
    for (const s of targetSamples) {
      lines.push(
        JSON.stringify({
          type: 'voice_sample',
          transcript: s.transcript,
          label: s.label,
          engine: s.engine ?? '',
          createdAt: s.createdAt,
        })
      );
    }

    const blob = new Blob([lines.join('\n')], {
      type: 'application/x-ndjson;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-lab-dataset-${new Date().toISOString().slice(0, 10)}.jsonl`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
}));
