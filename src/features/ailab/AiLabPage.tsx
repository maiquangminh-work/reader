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
import { getLocalTodayKey } from '../tasks/useTasksStore.ts';
import { useAiLabStore } from './useAiLabStore.ts';

type LabTab = 'models' | 'playground' | 'dataset';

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

  // Playground state
  const [playInput, setPlayInput] = useState('');
  const [playBusy, setPlayBusy] = useState(false);
  const [playTurns, setPlayTurns] = useState<
    Array<{
      id: string;
      role: 'user' | 'assistant' | 'error';
      text: string;
      userPrompt?: string;
      feedback?: 'good' | 'fixed';
    }>
  >([]);
  const [fixId, setFixId] = useState<string | null>(null);
  const [fixDraft, setFixDraft] = useState('');

  // Voice dataset recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sampleLabel, setSampleLabel] = useState('create_task');
  const [datasetError, setDatasetError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const activeModel =
    models.find((m) => m.id === activeModelId) ?? models[0] ?? null;

  const modelSamples = useMemo(
    () =>
      activeModel
        ? voiceSamples.filter((s) => s.modelId === activeModel.id)
        : [],
    [voiceSamples, activeModel]
  );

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
          voiceSamples: modelSamples.slice(-15).map((v) => ({
            transcript: v.transcript,
            label: v.label,
          })),
        },
        allowActions: false,
        todayKey: getLocalTodayKey(),
      });
      setPlayTurns((p) => [
        ...p,
        {
          id: `pa-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          userPrompt: clean,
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
    setDatasetError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || 'audio/webm',
        });
        if (blob.size > 400) {
          void handleTranscribeAndSave(blob);
        }
      };
      rec.start();
      setIsRecording(true);
    } catch {
      setDatasetError('Không thể truy cập micro. Hãy cấp quyền ghi âm.');
    }
  };

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <div>
            <h1>AI Lab &amp; Giọng nói</h1>
            <p className="home-date">
              Tạo và dạy các model cá nhân bằng tri thức, ví dụ mẫu, chấm điểm và dữ liệu giọng nói.
            </p>
          </div>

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
              ['dataset', 'Dữ liệu giọng nói', voiceSamples.length],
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
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                />
              )}
              <span>{label}</span>
              <span className="tasks-tab-count">{count}</span>
            </button>
          ))}
        </div>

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
              className="home-inline-form"
              style={{ marginTop: 12 }}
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

                <h3 className="home-space-heading" style={{ marginBottom: 10 }}>
                  Ví dụ huấn luyện mẫu ({activeModel.examples.length})
                </h3>

                <form
                  onSubmit={(e) => void handleAddExample(e)}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}
                >
                  <div className="ailab-field" style={{ marginBottom: 0 }}>
                    <input
                      type="text"
                      value={exInput}
                      onChange={(e) => setExInput(e.target.value)}
                      placeholder="Khi người dùng nói / hỏi..."
                    />
                  </div>
                  <div className="ailab-field" style={{ marginBottom: 0 }}>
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
                      <div style={{ fontSize: 13 }}>
                        <strong>Hỏi:</strong> {ex.input}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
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
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                              <button
                                type="button"
                                className="hub-btn is-primary"
                                style={{ padding: '4px 10px', fontSize: 11.5 }}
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

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
                  <select
                    className="voice-model-select"
                    style={{ maxWidth: 180 }}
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
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleTranscribeAndSave(f, f.name);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {isTranscribing && (
                  <p className="settings-note" style={{ marginBottom: 10 }}>
                    Đang chuyển giọng nói sang văn bản tiếng Việt...
                  </p>
                )}
                {datasetError && (
                  <p className="auth-error" style={{ marginBottom: 10 }}>
                    {datasetError}
                  </p>
                )}

                <div className="ailab-model-list">
                  {modelSamples.length === 0 ? (
                    <p className="settings-note" style={{ margin: 0 }}>
                      Chưa có mẫu giọng nói nào cho model <strong>{activeModel.name}</strong>. Bấm ghi âm hoặc tải file audio để tạo dataset huấn luyện.
                    </p>
                  ) : (
                    modelSamples.map((s) => (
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
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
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
