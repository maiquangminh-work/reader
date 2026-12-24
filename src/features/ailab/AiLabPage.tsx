import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  Mic,
  Plus,
  Send,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  sendPersonalModelChat,
  transcribeAudio,
} from '../../services/voiceApi.ts';
import { useAudioWaveform } from '../../shared/hooks/useAudioWaveform.ts';
import { getLocalTodayKey } from '../tasks/useTasksStore.ts';
import {
  ModelContextStrip,
  ThinkingLoader,
  ToolCallCard,
  type AgentTraceRecord,
  type AiLabTabKey,
  type ModelReadinessStats,
} from './AffectComponents.tsx';
import { useAiLabStore } from './useAiLabStore.ts';

type LabTab = AiLabTabKey;

interface PlaygroundTurn {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  userPrompt?: string;
  feedback?: 'good' | 'fixed';
  traces?: AgentTraceRecord[];
  durationMs?: number;
}

const VOICE_LABELS = [
  'create_task',
  'create_event',
  'chat',
  'ask_doc',
  'note',
];

function SampleAudioPlayer({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  if (!url) return null;
  return <audio controls src={url} preload="metadata" />;
}

export function AiLabPage() {
  const models = useAiLabStore((s) => s.models);
  const voiceSamples = useAiLabStore((s) => s.voiceSamples);
  const activeModelId = useAiLabStore((s) => s.activeModelId);
  const setActiveModelId = useAiLabStore((s) => s.setActiveModelId);
  const addModel = useAiLabStore((s) => s.addModel);
  const updateModel = useAiLabStore((s) => s.updateModel);
  const deleteModel = useAiLabStore((s) => s.deleteModel);
  const addTrainingExample = useAiLabStore((s) => s.addTrainingExample);
  const deleteTrainingExample = useAiLabStore((s) => s.deleteTrainingExample);
  const addVoiceSample = useAiLabStore((s) => s.addVoiceSample);
  const updateVoiceSample = useAiLabStore((s) => s.updateVoiceSample);
  const deleteVoiceSample = useAiLabStore((s) => s.deleteVoiceSample);
  const exportDatasetJsonl = useAiLabStore((s) => s.exportDatasetJsonl);

  const [tab, setTab] = useState<LabTab>('models');
  const [newModelName, setNewModelName] = useState('');
  const [exInput, setExInput] = useState('');
  const [exOutput, setExOutput] = useState('');

  const [playInput, setPlayInput] = useState('');
  const [playBusy, setPlayBusy] = useState(false);
  const [playTurns, setPlayTurns] = useState<PlaygroundTurn[]>([]);
  const [fixId, setFixId] = useState<string | null>(null);
  const [fixDraft, setFixDraft] = useState('');
  const playEndRef = useRef<HTMLDivElement | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [sampleLabel, setSampleLabel] = useState('create_task');
  const [labelFilter, setLabelFilter] = useState<string>('all');
  const [datasetError, setDatasetError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);
  const isStartingRecRef = useRef(false);

  const waveBars = useAudioWaveform(activeStream, isRecording, 7);

  const activeModel =
    models.find((m) => m.id === activeModelId) ?? models[0] ?? null;

  const modelSamples = useMemo(
    () =>
      activeModel
        ? voiceSamples.filter((s) => s.modelId === activeModel.id)
        : [],
    [voiceSamples, activeModel]
  );

  const labelCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const label of VOICE_LABELS) {
      counts[label] = 0;
    }
    for (const sample of modelSamples) {
      counts[sample.label] = (counts[sample.label] ?? 0) + 1;
    }
    return counts;
  }, [modelSamples]);

  const filteredSamples = useMemo(
    () =>
      labelFilter === 'all'
        ? modelSamples
        : modelSamples.filter((s) => s.label === labelFilter),
    [modelSamples, labelFilter]
  );

  const readinessStats: ModelReadinessStats | null = useMemo(() => {
    if (!activeModel) return null;
    let manualCount = 0;
    let goodCount = 0;
    let fixedCount = 0;
    for (const ex of activeModel.examples) {
      if (ex.source === 'manual') manualCount += 1;
      else if (ex.source === 'feedback-good') goodCount += 1;
      else fixedCount += 1;
    }
    return {
      modelName: activeModel.name,
      promptChars: activeModel.systemPrompt.trim().length,
      knowledgeChars: activeModel.knowledge.trim().length,
      manualCount,
      goodCount,
      fixedCount,
      voiceCount: modelSamples.length,
    };
  }, [activeModel, modelSamples.length]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (tab !== 'playground') return;
    playEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [tab, playTurns.length, playBusy]);

  const handleCreateModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newModelName.trim();
    if (!clean) return;
    setNewModelName('');
    await addModel({
      name: clean,
      description: 'Model cá nhân tự huấn luyện',
      systemPrompt: 'Trả lời ngắn gọn, tự nhiên và bám sát dữ liệu đã nạp.',
      knowledge: '',
    });
  };

  const handleAddExample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModel || !exInput.trim() || !exOutput.trim()) return;
    await addTrainingExample(activeModel.id, exInput, exOutput, 'manual');
    setExInput('');
    setExOutput('');
  };

  const handlePlaygroundSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = playInput.trim();
    if (!clean || !activeModel || playBusy) return;
    setPlayInput('');
    setPlayTurns((p) => [
      ...p,
      { id: `pu-${Date.now()}`, role: 'user', text: clean },
    ]);
    setPlayBusy(true);
    const started = performance.now();
    const recentSamples = modelSamples.slice(-15).map((v) => ({
      transcript: v.transcript,
      label: v.label,
    }));
    try {
      const res = await sendPersonalModelChat({
        message: clean,
        history: playTurns
          .filter((t) => t.role === 'user' || t.role === 'assistant')
          .slice(-8)
          .map((t) => ({ role: t.role as 'user' | 'assistant', content: t.text })),
        modelConfig: {
          name: activeModel.name,
          systemPrompt: activeModel.systemPrompt,
          knowledge: activeModel.knowledge,
          examples: activeModel.examples.map((ex) => ({
            input: ex.input,
            output: ex.output,
          })),
          voiceSamples: recentSamples,
        },
        allowActions: false,
        todayKey: getLocalTodayKey(),
      });
      const durationMs = Math.round(performance.now() - started);
      const trace: AgentTraceRecord = {
        id: `tr-play-${Date.now()}`,
        name: 'model.playground',
        summary: `${res.modelUsed} · ${res.intent}`,
        status: 'success',
        durationMs,
        input: {
          model: activeModel.name,
          examplesCount: activeModel.examples.length,
          voiceSamplesCount: recentSamples.length,
        },
        output: {
          intent: res.intent,
          modelUsed: res.modelUsed,
          replyChars: res.reply.length,
        },
      };
      setPlayTurns((p) => [
        ...p,
        {
          id: `pa-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          userPrompt: clean,
          traces: [trace],
          durationMs,
        },
      ]);
    } catch (err) {
      setPlayTurns((p) => [
        ...p,
        {
          id: `pe-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Lỗi gọi model.',
        },
      ]);
    } finally {
      setPlayBusy(false);
    }
  };

  const handleTranscribeAndSave = async (blob: Blob, fileName?: string) => {
    if (!activeModel) return;
    setDatasetError(null);
    setIsTranscribing(true);
    try {
      const res = await transcribeAudio(blob, fileName);
      await addVoiceSample({
        modelId: activeModel.id,
        transcript: res.transcript,
        label: sampleLabel,
        engine: res.engine,
        audioBlob: blob,
        mimeType: blob.type || 'audio/webm',
      });
    } catch (err) {
      setDatasetError(
        err instanceof Error ? err.message : 'Không thể xử lý tệp âm thanh.'
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const toggleRecordSample = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    if (isStartingRecRef.current) return;
    isStartingRecRef.current = true;
    let acquiredStream: MediaStream | null = null;
    setDatasetError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      acquiredStream = stream;
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setActiveStream(stream);
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (mountedRef.current) {
          setActiveStream(null);
        }
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || 'audio/webm',
        });
        if (blob.size > 400 && mountedRef.current) {
          void handleTranscribeAndSave(blob);
        }
      };
      rec.start();
      setIsRecording(true);
    } catch {
      acquiredStream?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (mountedRef.current) {
        setActiveStream(null);
        setIsRecording(false);
        setDatasetError('Không thể truy cập micro. Hãy cấp quyền ghi âm.');
      }
    } finally {
      isStartingRecRef.current = false;
    }
  };

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <h1>AI Lab</h1>

          <button
            type="button"
            className="hub-btn"
            onClick={() => exportDatasetJsonl(activeModel?.id)}
          >
            <Download size={15} /> Xuất dataset (.jsonl)
          </button>
        </header>

        <div className="tasks-tabs" role="tablist">
          {(
            [
              ['models', 'Model của tôi', models.length],
              ['playground', 'Thử nghiệm & Dạy', activeModel?.examples.length ?? 0],
              ['dataset', 'Dữ liệu giọng nói', modelSamples.length],
            ] as Array<[LabTab, string, number]>
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`tasks-tab-btn ${tab === id ? 'is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {tab === id && (
                <motion.span
                  layoutId="ailab-tab-pill"
                  className="sliding-pill"
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                />
              )}
              <span>{label}</span>
              <span className="tasks-tab-count">{count}</span>
            </button>
          ))}
        </div>

        {readinessStats && (
          <ModelContextStrip stats={readinessStats} onSelectTab={setTab} />
        )}

        <div className="ailab-grid">
          <aside className="hub-card">
            <div className="hub-card-header">
              <h2>Danh sách model</h2>
            </div>

            <div className="ailab-model-list">
              {models.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`ailab-model-item ${
                    activeModel?.id === m.id ? 'is-active' : ''
                  }`}
                  onClick={() => setActiveModelId(m.id)}
                >
                  <strong>{m.name}</strong>
                  <span>{m.examples.length} ví dụ mẫu</span>
                </button>
              ))}
            </div>

            <form
              className="home-inline-form ailab-model-form"
              onSubmit={(e) => void handleCreateModel(e)}
            >
              <input
                type="text"
                value={newModelName}
                onChange={(e) => setNewModelName(e.target.value)}
                placeholder="Tên model mới..."
              />
              <button type="submit" className="hub-btn is-primary" aria-label="Tạo model">
                <Plus size={14} />
              </button>
            </form>
          </aside>

          <section className="hub-card">
            {activeModel && tab === 'models' && (
              <>
                <div className="hub-card-header">
                  <h2>{activeModel.name}</h2>
                  {models.length > 1 && (
                    <button
                      type="button"
                      className="hub-btn is-danger"
                      onClick={() => void deleteModel(activeModel.id)}
                    >
                      <Trash2 size={14} /> Xóa
                    </button>
                  )}
                </div>

                <div className="ailab-field">
                  <label>Tên hiển thị</label>
                  <input
                    type="text"
                    value={activeModel.name}
                    onChange={(e) =>
                      void updateModel(activeModel.id, { name: e.target.value })
                    }
                  />
                </div>

                <div className="ailab-field">
                  <label>Tính cách &amp; chỉ dẫn hệ thống (System Prompt)</label>
                  <textarea
                    rows={3}
                    value={activeModel.systemPrompt}
                    onChange={(e) =>
                      void updateModel(activeModel.id, {
                        systemPrompt: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="ailab-field">
                  <label>Tri thức &amp; quy tắc riêng đã nạp</label>
                  <textarea
                    rows={4}
                    value={activeModel.knowledge}
                    onChange={(e) =>
                      void updateModel(activeModel.id, { knowledge: e.target.value })
                    }
                    placeholder="Dán thông tin cá nhân, quy ước làm việc, thuật ngữ riêng để model luôn ghi nhớ..."
                  />
                </div>

                <h3 className="home-space-heading ailab-section-heading">
                  Ví dụ huấn luyện mẫu ({activeModel.examples.length})
                </h3>

                <form
                  onSubmit={(e) => void handleAddExample(e)}
                  className="ailab-form-stack"
                >
                  <div className="ailab-field ailab-field-tight">
                    <input
                      type="text"
                      value={exInput}
                      onChange={(e) => setExInput(e.target.value)}
                      placeholder="Khi người dùng nói / hỏi..."
                    />
                  </div>
                  <div className="ailab-field ailab-field-tight">
                    <textarea
                      rows={2}
                      value={exOutput}
                      onChange={(e) => setExOutput(e.target.value)}
                      placeholder="Câu trả lời chuẩn mong muốn..."
                    />
                  </div>
                  <div>
                    <button type="submit" className="hub-btn is-primary">
                      <Plus size={14} /> Thêm ví dụ dạy
                    </button>
                  </div>
                </form>

                <div className="ailab-model-list">
                  {activeModel.examples.map((ex) => (
                    <div key={ex.id} className="ailab-example-card">
                      <div className="ailab-example-head">
                        <span className="home-phase-pill">
                          {ex.source === 'manual'
                            ? 'Nhập tay'
                            : ex.source === 'feedback-good'
                              ? 'Đánh giá chuẩn'
                              : 'Đã sửa lại'}
                        </span>
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() =>
                            void deleteTrainingExample(activeModel.id, ex.id)
                          }
                          aria-label="Xóa ví dụ"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="ailab-msg-text">
                        <strong>Hỏi:</strong> {ex.input}
                      </div>
                      <div className="ailab-msg-muted">
                        <strong>Đáp:</strong> {ex.output}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeModel && tab === 'playground' && (
              <>
                <div className="hub-card-header">
                  <h2>Thử nghiệm {activeModel.name}</h2>
                  <button
                    type="button"
                    className="hub-btn"
                    onClick={() => setPlayTurns([])}
                  >
                    Xóa phiên thử
                  </button>
                </div>

                <div className="ailab-chat-box">
                  {playTurns.length === 0 ? (
                    <p className="voice-empty-hint">
                      Gửi câu hỏi để xem model phản hồi dựa trên tri thức &amp; ví dụ bạn đã nạp, sau đó chấm Chuẩn / Sửa để dạy tiếp.
                    </p>
                  ) : (
                    playTurns.map((t) => (
                      <div key={t.id} className={`voice-msg is-${t.role}`}>
                        {t.role === 'assistant' && t.traces && t.traces.length > 0 && (
                          <div className="ailab-turn-traces">
                            {t.durationMs !== undefined && (
                              <div className="ailab-turn-meta">
                                <ThinkingLoader
                                  done
                                  durationMs={t.durationMs}
                                  phases={['Hoàn tất']}
                                  size="sm"
                                  variant="plain"
                                />
                              </div>
                            )}
                            {t.traces.map((trace) => (
                              <ToolCallCard key={trace.id} trace={trace} />
                            ))}
                          </div>
                        )}
                        <div>{t.text}</div>
                        {t.role === 'assistant' && t.userPrompt && (
                          <div className="voice-feedback-row">
                            <button
                              type="button"
                              className={`voice-fb-btn ${
                                t.feedback === 'good' ? 'is-saved' : ''
                              }`}
                              onClick={() => {
                                void addTrainingExample(
                                  activeModel.id,
                                  t.userPrompt!,
                                  t.text,
                                  'feedback-good'
                                );
                                setPlayTurns((prev) =>
                                  prev.map((x) =>
                                    x.id === t.id ? { ...x, feedback: 'good' } : x
                                  )
                                );
                              }}
                            >
                              <ThumbsUp size={11} />
                              {t.feedback === 'good' ? 'Đã nhớ' : 'Chuẩn'}
                            </button>
                            <button
                              type="button"
                              className={`voice-fb-btn ${
                                t.feedback === 'fixed' ? 'is-saved' : ''
                              }`}
                              onClick={() => {
                                setFixId(fixId === t.id ? null : t.id);
                                setFixDraft(t.text);
                              }}
                            >
                              <ThumbsDown size={11} />
                              {t.feedback === 'fixed' ? 'Đã dạy lại' : 'Sửa để dạy'}
                            </button>
                          </div>
                        )}
                        {fixId === t.id && (
                          <div className="voice-teach-box">
                            <textarea
                              rows={2}
                              value={fixDraft}
                              onChange={(e) => setFixDraft(e.target.value)}
                            />
                            <div className="ailab-fix-actions">
                              <button
                                type="button"
                                className="voice-fb-btn"
                                onClick={() => setFixId(null)}
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                className="hub-btn is-primary ailab-fix-save"
                                onClick={() => {
                                  if (!fixDraft.trim()) return;
                                  void addTrainingExample(
                                    activeModel.id,
                                    t.userPrompt!,
                                    fixDraft.trim(),
                                    'feedback-fix'
                                  );
                                  setPlayTurns((prev) =>
                                    prev.map((x) =>
                                      x.id === t.id ? { ...x, feedback: 'fixed' } : x
                                    )
                                  );
                                  setFixId(null);
                                }}
                              >
                                Lưu mẫu dạy
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  {playBusy && (
                    <div className="voice-msg is-assistant">
                      <ThinkingLoader
                        size="sm"
                        variant="plain"
                        phases={[
                          'Đối chiếu system prompt...',
                          'Tra cứu ví dụ mẫu...',
                          'Sinh phản hồi...',
                        ]}
                      />
                    </div>
                  )}
                  <div ref={playEndRef} />
                </div>

                <form
                  className="voice-text-form"
                  onSubmit={(e) => void handlePlaygroundSend(e)}
                >
                  <input
                    type="text"
                    value={playInput}
                    onChange={(e) => setPlayInput(e.target.value)}
                    placeholder={`Hỏi thử ${activeModel.name}...`}
                    disabled={playBusy}
                  />
                  <button
                    type="submit"
                    className="hub-btn is-primary"
                    disabled={playBusy || !playInput.trim()}
                  >
                    <Send size={14} /> Gửi
                  </button>
                </form>
              </>
            )}

            {activeModel && tab === 'dataset' && (
              <>
                <div className="hub-card-header">
                  <h2>Thu âm &amp; gán nhãn mẫu giọng nói</h2>
                </div>

                <div className="ailab-dataset-controls">
                  <select
                    className="voice-model-select ailab-label-select"
                    value={sampleLabel}
                    onChange={(e) => setSampleLabel(e.target.value)}
                    aria-label="Nhãn ý định"
                  >
                    {VOICE_LABELS.map((l) => (
                      <option key={l} value={l}>
                        Nhãn: {l}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className={`hub-btn ${isRecording ? 'is-danger' : 'is-primary'}`}
                    disabled={isTranscribing}
                    onClick={() => void toggleRecordSample()}
                  >
                    {isRecording ? (
                      <>
                        <Square size={14} /> Dừng &amp; lưu mẫu
                      </>
                    ) : (
                      <>
                        <Mic size={14} /> Ghi âm mẫu mới
                      </>
                    )}
                  </button>

                  <label className="hub-btn">
                    <Upload size={14} /> Tải file audio
                    <input
                      type="file"
                      accept="audio/*"
                      className="ailab-file-input"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleTranscribeAndSave(f, f.name);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {isRecording && (
                  <div className="ailab-waveform-row" role="status" aria-live="polite">
                    <div className="voice-waveform" aria-hidden="true">
                      {waveBars.map((level, idx) => (
                        <span
                          key={idx}
                          className="voice-wave-bar"
                          style={{ transform: `scaleY(${level})` }}
                        />
                      ))}
                    </div>
                    <span>Đang thu mẫu giọng nói cho nhãn {sampleLabel}...</span>
                  </div>
                )}

                {isTranscribing && (
                  <div className="ailab-status-row">
                    <ThinkingLoader
                      size="sm"
                      phases={[
                        'Đang tải mẫu âm thanh...',
                        'Chuyển giọng nói sang văn bản...',
                      ]}
                    />
                  </div>
                )}
                {datasetError && (
                  <p className="auth-error ailab-status-note">
                    {datasetError}
                  </p>
                )}

                {modelSamples.length > 0 && (
                  <div className="ailab-filter-row" role="group" aria-label="Lọc theo nhãn ý định">
                    <button
                      type="button"
                      aria-pressed={labelFilter === 'all'}
                      className={`ailab-filter-pill ${labelFilter === 'all' ? 'is-active' : ''}`}
                      onClick={() => setLabelFilter('all')}
                    >
                      Tất cả ({modelSamples.length})
                    </button>
                    {VOICE_LABELS.map((l) => (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={labelFilter === l}
                        className={`ailab-filter-pill ${labelFilter === l ? 'is-active' : ''}`}
                        onClick={() => setLabelFilter(l)}
                      >
                        {l} ({labelCounts[l] ?? 0})
                      </button>
                    ))}
                  </div>
                )}

                <div className="ailab-model-list">
                  {filteredSamples.length === 0 ? (
                    <p className="settings-note ailab-empty-note">
                      {modelSamples.length === 0 ? (
                        <>
                          Chưa có mẫu giọng nói nào cho model <strong>{activeModel.name}</strong>. Bấm ghi âm hoặc tải file audio để tạo dataset huấn luyện.
                        </>
                      ) : (
                        <>Không có mẫu nào thuộc nhãn {labelFilter}.</>
                      )}
                    </p>
                  ) : (
                    filteredSamples.map((s) => (
                      <div key={s.id} className="ailab-sample-card">
                        <div className="ailab-example-head">
                          <select
                            className="qc-select"
                            value={s.label}
                            onChange={(e) =>
                              void updateVoiceSample(s.id, {
                                label: e.target.value,
                              })
                            }
                          >
                            {VOICE_LABELS.map((l) => (
                              <option key={l} value={l}>
                                {l}
                              </option>
                            ))}
                          </select>
                          <div className="ailab-sample-meta">
                            {s.engine && (
                              <span className="home-recent-meta">{s.engine}</span>
                            )}
                            <button
                              type="button"
                              className="icon-btn-sm"
                              onClick={() => void deleteVoiceSample(s.id)}
                              aria-label="Xóa mẫu"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        <textarea
                          className="task-notes-area"
                          rows={2}
                          value={s.transcript}
                          onChange={(e) =>
                            void updateVoiceSample(s.id, {
                              transcript: e.target.value,
                            })
                          }
                        />

                        {s.audioBlob && <SampleAudioPlayer blob={s.audioBlob} />}
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
