import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { addDays, format } from 'date-fns';
import {
  ArrowRight,
  Mic,
  Send,
  Square,
  ThumbsDown,
  ThumbsUp,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  sendPersonalModelChat,
  transcribeAudio,
  type VoiceAction,
} from '../services/voiceApi.ts';
import type { VisibilityMode } from '../shared/config/appConfig.ts';
import { useAudioWaveform } from '../shared/hooks/useAudioWaveform.ts';
import { useAppStore } from '../shared/store/useAppStore.ts';
import { triggerHaptic } from '../shared/utils/ambientAudio.ts';
import {
  ThinkingLoader,
  ToolCallCard,
  type AgentTraceRecord,
} from '../features/ailab/AffectComponents.tsx';
import { useAiLabStore } from '../features/ailab/useAiLabStore.ts';
import {
  getLocalTodayKey,
  useTasksStore,
} from '../features/tasks/useTasksStore.ts';
import { useCalendarStore } from '../features/calendar/useCalendarStore.ts';

export type AppliedVoiceAction =
  | {
      kind: 'task';
      id: string;
      title: string;
      dueDate?: string;
      visibility: VisibilityMode;
    }
  | {
      kind: 'event';
      id: string;
      title: string;
      dateKey: string;
      startTime: string;
      endTime: string;
      visibility: VisibilityMode;
    };

interface VoiceTurn {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  userPrompt?: string;
  action?: VoiceAction;
  appliedAction?: AppliedVoiceAction;
  feedback?: 'good' | 'fixed';
  traces?: AgentTraceRecord[];
  durationMs?: number;
}

function shiftEventTime(
  startTime: string,
  endTime: string,
  deltaMin: number
): { startTime: string; endTime: string } {
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map((v) => Number.parseInt(v, 10));
    if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
    return h * 60 + m;
  };
  const toStr = (total: number) => {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
    return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(
      clamped % 60
    ).padStart(2, '0')}`;
  };
  const s = toMin(startTime);
  const e = Math.max(s + 30, toMin(endTime));
  const duration = e - s;
  const nextStart = Math.max(0, Math.min(23 * 60 + 59 - duration, s + deltaMin));
  return {
    startTime: toStr(nextStart),
    endTime: toStr(nextStart + duration),
  };
}

  const setEventStartKeepingDuration = (
    oldStart: string,
    oldEnd: string,
    newStart: string
  ): { startTime: string; endTime: string } => {
    const toMin = (t: string) => {
      const [h, m] = t.split(':').map((v) => Number.parseInt(v, 10));
      if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
      return h * 60 + m;
    };
    const toStr = (total: number) => {
      const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
      return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(
        clamped % 60
      ).padStart(2, '0')}`;
    };
    const duration = Math.max(30, toMin(oldEnd) - toMin(oldStart));
    const nextStart = Math.max(0, Math.min(23 * 60 + 59, toMin(newStart)));
    const nextEnd = Math.min(23 * 60 + 59, nextStart + duration);
    return {
      startTime: toStr(nextStart),
      endTime: toStr(Math.max(nextStart, nextEnd)),
    };
  };

function speakVietnamese(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'vi-VN';
    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) utter.voice = viVoice;
    utter.rate = 1.04;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore TTS unsupported errors
  }
}

export function VoiceOrb() {
  const models = useAiLabStore((s) => s.models);
  const voiceSamples = useAiLabStore((s) => s.voiceSamples);
  const activeModelId = useAiLabStore((s) => s.activeModelId);
  const setActiveModelId = useAiLabStore((s) => s.setActiveModelId);
  const addTrainingExample = useAiLabStore((s) => s.addTrainingExample);

  const isOpen = useAppStore((s) => s.isVoiceOpen);
  const voiceAutoListen = useAppStore((s) => s.voiceAutoListen);
  const voicePrompt = useAppStore((s) => s.voicePrompt);
  const openVoice = useAppStore((s) => s.openVoice);
  const closeVoice = useAppStore((s) => s.closeVoice);
  const consumeVoiceIntent = useAppStore((s) => s.consumeVoiceIntent);

  const [isRecording, setIsRecording] = useState(false);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [busyPhase, setBusyPhase] = useState<'transcribing' | 'thinking' | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [teachingId, setTeachingId] = useState<string | null>(null);
  const [teachDraft, setTeachDraft] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const intentHandledRef = useRef<string>('');
  const mountedRef = useRef(true);

  const waveBars = useAudioWaveform(activeStream, isRecording, 7);

  const activeModel =
    models.find((m) => m.id === activeModelId) ?? models[0] ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns.length, isBusy]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeVoice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeVoice]);

  useEffect(() => {
    if (!isOpen) {
      intentHandledRef.current = '';
      return;
    }
    if (!voiceAutoListen && !voicePrompt) return;
    const sig = `${voiceAutoListen ? '1' : '0'}:${voicePrompt ?? ''}`;
    if (intentHandledRef.current === sig) return;
    intentHandledRef.current = sig;

    const intent = consumeVoiceIntent();
    if (intent.prompt) {
      void handleUserPrompt(intent.prompt);
    } else if (intent.autoListen && !isRecording) {
      void startRecording();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, voiceAutoListen, voicePrompt]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (recorderRef.current) {
        recorderRef.current.onstop = null;
        if (recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
        recorderRef.current = null;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const executeAction = async (
    action: VoiceAction | undefined
  ): Promise<{ applied?: AppliedVoiceAction; trace?: AgentTraceRecord }> => {
    if (!action) return {};
    const started = performance.now();
    if (action.type === 'create_task') {
      const created = await useTasksStore.getState().addTask({
        title: action.title,
        dueDate: action.dueDate ?? getLocalTodayKey(),
        priority: action.priority ?? 'medium',
        notes: action.notes,
      });
      const durationMs = Math.round(performance.now() - started);
      return {
        applied: {
          kind: 'task',
          id: created.id,
          title: created.title,
          dueDate: created.dueDate,
          visibility: created.visibility,
        },
        trace: {
          id: `tr-task-${Date.now()}`,
          name: 'amore.create_task',
          summary: `Đã tạo việc ${created.title}`,
          status: 'success',
          durationMs,
          input: {
            title: action.title,
            dueDate: action.dueDate ?? getLocalTodayKey(),
            priority: action.priority ?? 'medium',
          },
          output: {
            id: created.id,
            title: created.title,
            dueDate: created.dueDate,
            visibility: created.visibility,
          },
        },
      };
    }
    if (action.type === 'create_event') {
      const created = await useCalendarStore.getState().addEvent({
        title: action.title,
        dateKey: action.dateKey,
        startTime: action.startTime,
        endTime: action.endTime,
        description: action.notes,
      });
      const durationMs = Math.round(performance.now() - started);
      return {
        applied: {
          kind: 'event',
          id: created.id,
          title: created.title,
          dateKey: created.dateKey,
          startTime: created.startTime,
          endTime: created.endTime,
          visibility: created.visibility,
        },
        trace: {
          id: `tr-event-${Date.now()}`,
          name: 'amore.create_event',
          summary: `Đã tạo lịch ${created.title}`,
          status: 'success',
          durationMs,
          input: {
            title: action.title,
            dateKey: action.dateKey,
            startTime: action.startTime,
            endTime: action.endTime,
          },
          output: {
            id: created.id,
            title: created.title,
            dateKey: created.dateKey,
            startTime: created.startTime,
            endTime: created.endTime,
            visibility: created.visibility,
          },
        },
      };
    }
    return {};
  };

  const patchAppliedAction = (turnId: string, next: AppliedVoiceAction) => {
    setTurns((prev) =>
      prev.map((t) => (t.id === turnId ? { ...t, appliedAction: next } : t))
    );
  };

  const handleToggleActionOwner = async (turn: VoiceTurn) => {
    const applied = turn.appliedAction;
    if (!applied) return;
    const nextVis: VisibilityMode =
      applied.visibility === 'shared' ? 'private' : 'shared';
    triggerHaptic(10);
    if (applied.kind === 'task') {
      await useTasksStore.getState().updateTask(applied.id, { visibility: nextVis });
    } else {
      await useCalendarStore
        .getState()
        .updateEvent(applied.id, { visibility: nextVis });
    }
    patchAppliedAction(turn.id, { ...applied, visibility: nextVis });
  };

  const handleTaskDateTweak = async (turn: VoiceTurn, dueDate: string) => {
    const applied = turn.appliedAction;
    if (!applied || applied.kind !== 'task') return;
    triggerHaptic(10);
    await useTasksStore.getState().updateTask(applied.id, { dueDate, status: 'todo' });
    patchAppliedAction(turn.id, { ...applied, dueDate });
  };

  const handleEventShift = async (turn: VoiceTurn, deltaMin: number) => {
    const applied = turn.appliedAction;
    if (!applied || applied.kind !== 'event') return;
    const next = shiftEventTime(applied.startTime, applied.endTime, deltaMin);
    triggerHaptic(10);
    await useCalendarStore.getState().updateEvent(applied.id, next);
    patchAppliedAction(turn.id, { ...applied, ...next });
  };

  const handleEventStartInput = async (turn: VoiceTurn, newStart: string) => {
    const applied = turn.appliedAction;
    if (!applied || applied.kind !== 'event' || !newStart) return;
    const next = setEventStartKeepingDuration(
      applied.startTime,
      applied.endTime,
      newStart
    );
    await useCalendarStore.getState().updateEvent(applied.id, next);
    patchAppliedAction(turn.id, { ...applied, ...next });
  };

  const handleUserPrompt = async (
    rawText: string,
    transcribeTrace?: AgentTraceRecord
  ) => {
    const clean = rawText.trim();
    if (isBusy && !transcribeTrace) return;
    if (!clean || !activeModel) {
      setIsBusy(false);
      setBusyPhase(null);
      return;
    }

    const userTurn: VoiceTurn = {
      id: `vu-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const history = turns
      .filter((t) => t.role === 'user' || t.role === 'assistant')
      .slice(-8)
      .map((t) => ({ role: t.role as 'user' | 'assistant', content: t.text }));

    setTurns((prev) => [...prev, userTurn]);
    setIsBusy(true);
    setBusyPhase('thinking');

    const traces: AgentTraceRecord[] = transcribeTrace ? [transcribeTrace] : [];
    const inferStart = performance.now();

    try {
      const modelSamples = voiceSamples
        .filter((s) => s.modelId === activeModel.id)
        .slice(-12)
        .map((s) => ({ transcript: s.transcript, label: s.label }));

      const res = await sendPersonalModelChat({
        message: clean,
        history,
        modelConfig: {
          name: activeModel.name,
          systemPrompt: activeModel.systemPrompt,
          knowledge: activeModel.knowledge,
          examples: activeModel.examples.map((e) => ({
            input: e.input,
            output: e.output,
          })),
          voiceSamples: modelSamples,
        },
        allowActions: true,
        todayKey: getLocalTodayKey(),
      });

      const inferDurationMs = Math.round(performance.now() - inferStart);
      traces.push({
        id: `tr-infer-${Date.now()}`,
        name: 'model.infer',
        summary: `${res.modelUsed} · ${res.intent}`,
        status: 'success',
        durationMs: inferDurationMs,
        input: {
          model: activeModel.name,
          examplesCount: activeModel.examples.length,
          voiceSamplesCount: modelSamples.length,
        },
        output: {
          hasAction: Boolean(res.action),
          replyChars: res.reply.length,
        },
      });

      const { applied: appliedAction, trace: actionTrace } =
        await executeAction(res.action);
      if (actionTrace) {
        traces.push(actionTrace);
      }

      const totalDurationMs = traces.reduce(
        (acc, t) => acc + (t.durationMs ?? 0),
        0
      );

      setTurns((prev) => [
        ...prev,
        {
          id: `va-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          userPrompt: clean,
          action: res.action,
          appliedAction,
          traces,
          durationMs: totalDurationMs,
        },
      ]);

      if (ttsEnabled) {
        speakVietnamese(res.reply);
      }
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          id: `ve-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Không thể xử lý yêu cầu.',
        },
      ]);
    } finally {
      setIsBusy(false);
      setBusyPhase(null);
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setIsRecording(false);
  };

  const isStartingRecRef = useRef(false);

  const startRecording = async () => {
    if (isBusy || isRecording || isStartingRecRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setTurns((prev) => [
        ...prev,
        {
          id: `ve-${Date.now()}`,
          role: 'error',
          text: 'Trình duyệt không hỗ trợ micro. Hãy gõ lệnh ở ô bên dưới.',
        },
      ]);
      return;
    }

    isStartingRecRef.current = true;
    let acquiredStream: MediaStream | null = null;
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
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (!mountedRef.current) return;
        setActiveStream(null);
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 400) return;

        const sizeKB = Math.round((blob.size / 1024) * 10) / 10;
        const transcribeStart = performance.now();
        setIsBusy(true);
        setBusyPhase('transcribing');
        void transcribeAudio(blob)
          .then((res) => {
            if (!mountedRef.current) return;
            const transcribeTrace: AgentTraceRecord = {
              id: `tr-stt-${Date.now()}`,
              name: 'voice.transcribe',
              summary: `Nhận diện qua ${res.engine}`,
              status: 'success',
              durationMs: Math.round(performance.now() - transcribeStart),
              input: { mimeType, sizeKB },
              output: { engine: res.engine, transcript: res.transcript },
            };
            return handleUserPrompt(res.transcript, transcribeTrace);
          })
          .catch((err) => {
            if (!mountedRef.current) return;
            setIsBusy(false);
            setBusyPhase(null);
            setTurns((prev) => [
              ...prev,
              {
                id: `ve-${Date.now()}`,
                role: 'error',
                text:
                  err instanceof Error
                    ? err.message
                    : 'Không thể nhận diện giọng nói.',
              },
            ]);
          });
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      acquiredStream?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (mountedRef.current) {
        setActiveStream(null);
        setIsRecording(false);
        setTurns((prev) => [
          ...prev,
          {
            id: `ve-${Date.now()}`,
            role: 'error',
            text: 'Chưa được cấp quyền micro trên thiết bị này.',
          },
        ]);
      }
    } finally {
      isStartingRecRef.current = false;
    }
  };

  const handleFeedbackGood = async (turn: VoiceTurn) => {
    if (!activeModel || !turn.userPrompt) return;
    await addTrainingExample(
      activeModel.id,
      turn.userPrompt,
      turn.text,
      'feedback-good'
    );
    setTurns((prev) =>
      prev.map((t) => (t.id === turn.id ? { ...t, feedback: 'good' } : t))
    );
  };

  const handleSaveFix = async (turn: VoiceTurn) => {
    if (!activeModel || !turn.userPrompt || !teachDraft.trim()) return;
    await addTrainingExample(
      activeModel.id,
      turn.userPrompt,
      teachDraft.trim(),
      'feedback-fix'
    );
    setTurns((prev) =>
      prev.map((t) => (t.id === turn.id ? { ...t, feedback: 'fixed' } : t))
    );
    setTeachingId(null);
    setTeachDraft('');
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.section
            className="voice-panel"
            aria-label="Trợ lý giọng nói"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="voice-panel-header">
              <select
                className="voice-model-select"
                value={activeModel?.id ?? ''}
                onChange={(e) => setActiveModelId(e.target.value)}
                aria-label="Chọn model cá nhân"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => {
                  setTtsEnabled((v) => !v);
                  if (ttsEnabled && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                title={ttsEnabled ? 'Tắt đọc trả lời' : 'Bật đọc trả lời (TTS)'}
              >
                {ttsEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>

              <Link
                to="/ai-lab"
                className="hub-link"
                onClick={() => closeVoice()}
                title="Mở AI Lab để huấn luyện model"
              >
                AI Lab
              </Link>

              <button
                type="button"
                className="icon-btn-sm"
                onClick={() => closeVoice()}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            <div className="voice-panel-body">
              {turns.length === 0 ? (
                <div className="voice-empty-hint">
                  Bấm micro để nói hoặc gõ lệnh bên dưới.
                </div>
              ) : (
                turns.map((turn) => (
                  <div key={turn.id} className={`voice-msg is-${turn.role}`}>
                    {turn.role === 'assistant' && turn.traces && turn.traces.length > 0 && (
                      <div className="ailab-turn-traces">
                        {turn.durationMs !== undefined && (
                          <div className="ailab-turn-meta">
                            <ThinkingLoader
                              done
                              durationMs={turn.durationMs}
                              phases={['Hoàn tất']}
                              size="sm"
                              variant="plain"
                            />
                          </div>
                        )}
                        {turn.traces.map((trace) => (
                          <ToolCallCard key={trace.id} trace={trace} />
                        ))}
                      </div>
                    )}
                    <div>{turn.text}</div>

                    {turn.appliedAction && (
                      <div className="voice-interactive-card">
                        <div className="voice-ic-head">
                          <strong className="voice-ic-title">
                            {turn.appliedAction.title}
                          </strong>
                          <span className="voice-ic-meta">
                            {turn.appliedAction.kind === 'task'
                              ? turn.appliedAction.dueDate ?? 'Inbox'
                              : `${turn.appliedAction.dateKey} · ${turn.appliedAction.startTime}–${turn.appliedAction.endTime}`}
                          </span>
                        </div>

                        <div className="voice-ic-controls">
                          <button
                            type="button"
                            className={`vis-toggle-pill ${
                              turn.appliedAction.visibility === 'shared'
                                ? 'is-shared'
                                : 'is-private'
                            }`}
                            onClick={() => handleToggleActionOwner(turn)}
                          >
                            <User size={11} />
                            {turn.appliedAction.visibility === 'shared'
                              ? 'Sophie'
                              : 'Lawrence'}
                          </button>

                          {turn.appliedAction.kind === 'task' ? (
                            <>
                              <button
                                type="button"
                                className="voice-ic-btn"
                                onClick={() =>
                                  handleTaskDateTweak(turn, getLocalTodayKey())
                                }
                              >
                                Hôm nay
                              </button>
                              <button
                                type="button"
                                className="voice-ic-btn"
                                onClick={() =>
                                  handleTaskDateTweak(
                                    turn,
                                    format(addDays(new Date(), 1), 'yyyy-MM-dd')
                                  )
                                }
                              >
                                Ngày mai
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="voice-ic-btn"
                                onClick={() => handleEventShift(turn, -30)}
                              >
                                -30p
                              </button>
                              <button
                                type="button"
                                className="voice-ic-btn"
                                onClick={() => handleEventShift(turn, 30)}
                              >
                                +30p
                              </button>
                              <input
                                type="time"
                                className="voice-ic-time"
                                aria-label="Giờ bắt đầu"
                                value={turn.appliedAction.startTime}
                                onChange={(e) =>
                                  void handleEventStartInput(turn, e.target.value)
                                }
                              />
                            </>
                          )}

                          <Link
                            to={
                              turn.appliedAction.kind === 'task'
                                ? '/tasks'
                                : '/calendar'
                            }
                            className="voice-ic-link"
                            onClick={() => closeVoice()}
                          >
                            Mở <ArrowRight size={11} />
                          </Link>
                        </div>
                      </div>
                    )}

                    {turn.role === 'assistant' && turn.userPrompt && (
                      <div className="voice-feedback-row">
                        <button
                          type="button"
                          className={`voice-fb-btn ${turn.feedback === 'good' ? 'is-saved' : ''}`}
                          onClick={() => void handleFeedbackGood(turn)}
                        >
                          <ThumbsUp size={11} />
                          {turn.feedback === 'good' ? 'Đã nhớ mẫu' : 'Chuẩn'}
                        </button>
                        <button
                          type="button"
                          className={`voice-fb-btn ${turn.feedback === 'fixed' ? 'is-saved' : ''}`}
                          onClick={() => {
                            setTeachingId(teachingId === turn.id ? null : turn.id);
                            setTeachDraft(turn.text);
                          }}
                        >
                          <ThumbsDown size={11} />
                          {turn.feedback === 'fixed' ? 'Đã dạy lại' : 'Sửa để dạy'}
                        </button>
                      </div>
                    )}

                    {teachingId === turn.id && (
                      <div className="voice-teach-box">
                        <textarea
                          rows={2}
                          value={teachDraft}
                          onChange={(e) => setTeachDraft(e.target.value)}
                          placeholder="Nhập câu trả lời đúng để model học theo..."
                        />
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="voice-fb-btn"
                            onClick={() => setTeachingId(null)}
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            className="hub-btn is-primary"
                            style={{ padding: '4px 10px', fontSize: 11.5 }}
                            onClick={() => void handleSaveFix(turn)}
                          >
                            Lưu mẫu dạy
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
              {isBusy && (
                <div className="voice-msg is-assistant">
                  <ThinkingLoader
                    size="sm"
                    variant="plain"
                    phases={
                      busyPhase === 'transcribing'
                        ? ['Đang tách giọng nói...', 'Nhận diện tiếng Việt...']
                        : [
                            'Đọc tri thức model...',
                            'Phân tích hành động...',
                            'Soạn phản hồi...',
                          ]
                    }
                  />
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="voice-panel-footer">
              <div className="voice-mic-row">
                <div className="voice-status-group">
                  {isRecording && (
                    <div className="voice-waveform" aria-hidden="true">
                      {waveBars.map((level, idx) => (
                        <span
                          key={idx}
                          className="voice-wave-bar"
                          style={{ transform: `scaleY(${level})` }}
                        />
                      ))}
                    </div>
                  )}
                  <span className="voice-status-text">
                    {isRecording
                      ? 'Đang ghi âm... bấm để gửi'
                      : isBusy
                        ? busyPhase === 'transcribing'
                          ? 'Đang nhận diện giọng nói...'
                          : 'Đang suy nghĩ...'
                        : 'Sẵn sàng nghe lệnh'}
                  </span>
                </div>
                <button
                  type="button"
                  className={`voice-mic-btn ${isRecording ? 'is-recording' : ''}`}
                  disabled={isBusy}
                  onClick={() =>
                    isRecording ? stopRecording() : void startRecording()
                  }
                  aria-label={isRecording ? 'Dừng và gửi' : 'Bắt đầu ghi âm'}
                >
                  {isRecording ? <Square size={18} /> : <Mic size={20} />}
                </button>
              </div>

              <form
                className="voice-text-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = textInput;
                  setTextInput('');
                  void handleUserPrompt(val);
                }}
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Hoặc gõ lệnh cho model..."
                  disabled={isBusy}
                />
                <button
                  type="submit"
                  className="icon-btn"
                  disabled={isBusy || !textInput.trim()}
                  aria-label="Gửi"
                >
                  <Send size={16} />
                </button>
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        className={`voice-fab ${isRecording ? 'is-listening' : ''}`}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
        onClick={() => (isOpen ? closeVoice() : openVoice())}
        aria-label={isOpen ? 'Đóng trợ lý giọng nói' : 'Mở trợ lý giọng nói'}
        title={isOpen ? 'Đóng trợ lý giọng nói' : 'Trợ lý giọng nói'}
      >
        {isRecording ? (
          <>
            <div className="voice-waveform is-fab" aria-hidden="true">
              {waveBars.map((level, idx) => (
                <span
                  key={idx}
                  className="voice-wave-bar"
                  style={{ transform: `scaleY(${level})` }}
                />
              ))}
            </div>
            <span className="voice-fab-label">Đang nghe...</span>
          </>
        ) : isOpen ? (
          <>
            <X size={15} />
            <span className="voice-fab-label">Đóng</span>
          </>
        ) : (
          <>
            <Mic size={15} className="voice-fab-icon" />
            <span className="voice-fab-label">Voice</span>
          </>
        )}
      </motion.button>
    </>
  );
}
