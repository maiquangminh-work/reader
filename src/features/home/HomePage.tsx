import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Inbox,
  Mic,
  Pause,
  Play,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  getProfileName,
  type VisibilityMode,
} from '../../shared/config/appConfig.ts';
import { AnimatedCheck } from '../../shared/components/AnimatedCheck.tsx';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { usePomodoroStore } from '../../shared/store/usePomodoroStore.ts';
import { triggerHaptic } from '../../shared/utils/ambientAudio.ts';
import { formatTimer } from '../../app/PomodoroBar.tsx';
import { getLocalTodayKey, useTasksStore } from '../tasks/useTasksStore.ts';
import { useAiLabStore } from '../ailab/useAiLabStore.ts';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const CONTAINER_VARIANTS = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_OUT },
  },
};

function getGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function HomePage() {
  const activeProfile = useAppStore((s) => s.activeProfile);
  const coupleNotes = useAppStore((s) => s.coupleNotes);
  const sendCoupleNote = useAppStore((s) => s.sendCoupleNote);
  const dismissCoupleNote = useAppStore((s) => s.dismissCoupleNote);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const openVoice = useAppStore((s) => s.openVoice);

  const tasks = useTasksStore((s) => s.tasks);
  const addTask = useTasksStore((s) => s.addTask);
  const toggleTaskDone = useTasksStore((s) => s.toggleTaskDone);
  const sendTaskToPartner = useTasksStore((s) => s.sendTaskToPartner);

  const pomoSeconds = usePomodoroStore((s) => s.secondsLeft);
  const pomoRunning = usePomodoroStore((s) => s.isRunning);
  const togglePomo = usePomodoroStore((s) => s.toggleRunning);

  const models = useAiLabStore((s) => s.models);
  const activeModelId = useAiLabStore((s) => s.activeModelId);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);
  const [coupleNoteDraft, setCoupleNoteDraft] = useState('');
  const [coupleNoteSentToast, setCoupleNoteSentToast] = useState<string | null>(null);
  const [handoffToast, setHandoffToast] = useState<string | null>(null);

  const now = new Date();
  const todayKey = getLocalTodayKey();
  const partnerProfile: VisibilityMode =
    activeProfile === 'shared' ? 'private' : 'shared';
  const partnerName = getProfileName(partnerProfile);
  const partnerInitial = partnerProfile === 'private' ? 'L' : 'S';
  const pinnedForMe = coupleNotes[activeProfile];
  const greeting = `${getGreeting(now.getHours())}, ${getProfileName(activeProfile)}`;
  const dateLabel = format(now, "EEEE, dd 'tháng' MM", { locale: vi });

  const todayOpenTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.visibility === activeProfile &&
          t.status !== 'done' &&
          Boolean(t.dueDate && t.dueDate <= todayKey)
      ),
    [tasks, todayKey, activeProfile]
  );

  const todayDoneTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.visibility === activeProfile &&
          t.status === 'done' &&
          Boolean(t.dueDate && t.dueDate <= todayKey)
      ),
    [tasks, todayKey, activeProfile]
  );

  const activeModel =
    models.find((m) => m.id === activeModelId) ?? models[0] ?? null;

  const handleQuickAddToday = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTaskTitle.trim();
    if (!clean) return;
    setNewTaskTitle('');
    await addTask({ title: clean, dueDate: todayKey, visibility: activeProfile });
  };

  const handleSaveNoteToInbox = async () => {
    const clean = quickNote.trim();
    if (!clean) return;
    setQuickNote('');
    await addTask({ title: clean, dueDate: undefined, visibility: activeProfile });
    setNoteSavedToast(true);
    window.setTimeout(() => setNoteSavedToast(false), 2000);
  };

  const handleAskAiWithNote = () => {
    const clean = quickNote.trim();
    if (!clean) return;
    setQuickNote('');
    openVoice({ prompt: clean });
  };

  const handleSendCoupleNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = coupleNoteDraft.trim();
    if (!clean) return;
    sendCoupleNote(partnerProfile, clean, activeProfile);
    setCoupleNoteDraft('');
    triggerHaptic(12);
    setCoupleNoteSentToast(`Đã ghim cho ${partnerName}`);
    window.setTimeout(() => setCoupleNoteSentToast(null), 2000);
  };

  const handleHandoffTask = async (taskId: string) => {
    const nextVis = await sendTaskToPartner(taskId);
    if (!nextVis) return;
    triggerHaptic(14);
    setHandoffToast(`Đã chuyển sang ${getProfileName(nextVis)}`);
    window.setTimeout(() => setHandoffToast(null), 2000);
  };

  const isAllDone = todayDoneTasks.length > 0 && todayOpenTasks.length === 0;

  return (
    <div className="hub-page">
      <motion.div
        className="home-page-inner"
        variants={CONTAINER_VARIANTS}
        initial="hidden"
        animate="show"
      >
        <motion.header className="home-header" variants={ITEM_VARIANTS}>
          <div className="home-header-title">
            <h1>
              <AnimatePresence mode="wait">
                <motion.span
                  key={activeProfile}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  style={{ display: 'inline-block' }}
                >
                  {greeting}
                </motion.span>
              </AnimatePresence>
            </h1>
            <span className="home-header-date">{dateLabel}</span>
          </div>

          <div className="home-header-actions">
            <button
              type="button"
              className={`bento-pomo-pill ${pomoRunning ? 'is-running' : ''}`}
              onClick={togglePomo}
              title={pomoRunning ? 'Tạm dừng Pomodoro' : 'Bắt đầu Pomodoro 25 phút'}
            >
              {pomoRunning && <span className="bento-pomo-dot" aria-hidden="true" />}
              {pomoRunning ? <Pause size={13} /> : <Play size={13} />}
              <span>{formatTimer(pomoSeconds)}</span>
            </button>

            <button
              type="button"
              className="hub-btn is-primary home-header-cta"
              onClick={() => setQuickCaptureOpen(true)}
            >
              <Plus size={15} />
              <span>Việc mới</span>
            </button>
          </div>
        </motion.header>

        <motion.section className="couple-note-bar" variants={ITEM_VARIANTS}>
          {pinnedForMe && (
            <div className="couple-note-pinned">
              <span className="couple-note-text">
                <strong>Lời nhắn từ {getProfileName(pinnedForMe.from)}:</strong>{' '}
                {pinnedForMe.text}
              </span>
              <button
                type="button"
                className="couple-note-dismiss"
                onClick={() => {
                  triggerHaptic(10);
                  dismissCoupleNote(activeProfile);
                }}
                title="Đã đọc"
                aria-label="Đã đọc lời nhắn"
              >
                <Check size={14} />
              </button>
            </div>
          )}

          <form className="couple-note-form" onSubmit={handleSendCoupleNote}>
            <input
              type="text"
              value={coupleNoteDraft}
              onChange={(e) => setCoupleNoteDraft(e.target.value)}
              placeholder={`Ghim lời nhắn nhanh cho ${partnerName}...`}
              aria-label={`Ghim lời nhắn nhanh cho ${partnerName}`}
            />
            {coupleNoteSentToast && (
              <span className="couple-note-confirm">{coupleNoteSentToast}</span>
            )}
            <button
              type="submit"
              className="couple-note-send"
              disabled={!coupleNoteDraft.trim()}
              aria-label={`Gửi lời nhắn cho ${partnerName}`}
            >
              <Send size={13} />
              <span>Gửi</span>
            </button>
          </form>
        </motion.section>

        <motion.section className="home-focus-grid" variants={ITEM_VARIANTS}>
          <div className={`bento-card bento-tasks-card ${isAllDone ? 'is-all-done' : ''}`}>
            <div className="bento-card-header">
              <h2 className="bento-card-title">
                Việc hôm nay
                <span className="bento-card-count">{todayOpenTasks.length}</span>
                {handoffToast && (
                  <span className="bento-handoff-pill">{handoffToast}</span>
                )}
              </h2>
              <Link to="/tasks" className="hub-link">
                Tất cả
              </Link>
            </div>

            <form
              className="bento-quick-add"
              onSubmit={(e) => void handleQuickAddToday(e)}
            >
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Thêm việc nhanh cho hôm nay rồi nhấn Enter..."
                aria-label="Thêm việc nhanh cho hôm nay"
              />
              <button
                type="button"
                className="bento-mic-inline"
                onClick={() => openVoice({ autoListen: true })}
                title="Nói để thêm việc"
                aria-label="Nói để thêm việc"
              >
                <Mic size={14} />
              </button>
            </form>

            {todayOpenTasks.length === 0 ? (
              <div className="bento-empty">
                <p>Hôm nay đã gọn gàng. Bạn có thể thêm việc mới ở trên hoặc xem toàn bộ danh sách.</p>
                <Link to="/tasks" className="bento-empty-btn">
                  Mở danh sách việc <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <ul className="bento-task-list">
                <AnimatePresence initial={false}>
                  {todayOpenTasks.slice(0, 8).map((task) => (
                    <motion.li
                      key={task.id}
                      layout="position"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="bento-task-item"
                    >
                      <button
                        type="button"
                        className="bento-task-check"
                        onClick={() => void toggleTaskDone(task.id)}
                        aria-label={`Đánh dấu hoàn thành ${task.title}`}
                      >
                        <AnimatedCheck checked={false} />
                      </button>
                      <span className="bento-task-title">{task.title}</span>
                      <button
                        type="button"
                        className={`bento-handoff-btn is-${partnerProfile === 'private' ? 'lawrence' : 'sophie'}`}
                        onClick={() => void handleHandoffTask(task.id)}
                        title={`Chuyển việc này sang ${partnerName}`}
                        aria-label={`Chuyển việc ${task.title} sang ${partnerName}`}
                      >
                        <ArrowUpRight size={12} />
                        <span>{partnerInitial}</span>
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}

            {todayDoneTasks.length > 0 && (
              <div className="bento-task-done-group">
                <div className="bento-done-heading">
                  Đã xong · {todayDoneTasks.length}
                </div>
                <ul className="bento-task-list">
                  {todayDoneTasks.slice(0, 4).map((task) => (
                    <li key={task.id} className="bento-task-item is-done">
                      <button
                        type="button"
                        className="bento-task-check is-done"
                        onClick={() => void toggleTaskDone(task.id)}
                        aria-label={`Mở lại ${task.title}`}
                      >
                        <AnimatedCheck checked />
                      </button>
                      <span className="bento-task-title">{task.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="bento-card bento-note-card">
            <div className="bento-card-header">
              <h2 className="bento-card-title">Ghi chú nhanh</h2>
              <div className="bento-note-meta">
                {activeModel && (
                  <span className="bento-model-tag" title={activeModel.name}>
                    {activeModel.name}
                  </span>
                )}
                <Link to="/ai-lab" className="hub-link">
                  AI Lab
                </Link>
              </div>
            </div>

            <textarea
              className="bento-note-area"
              rows={6}
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="Ghi lại ý tưởng, việc chợt nghĩ ra hoặc câu hỏi cho AI..."
              aria-label="Ghi chú nhanh"
            />

            <div className="bento-note-footer">
              <button
                type="button"
                className="bento-mic-inline"
                onClick={() => openVoice({ autoListen: true })}
                title="Ghi âm nhanh"
                aria-label="Ghi âm nhanh"
              >
                <Mic size={15} />
              </button>

              {noteSavedToast && (
                <span className="bento-note-saved">Đã lưu vào Inbox</span>
              )}

              <div className="bento-note-actions">
                <button
                  type="button"
                  className="bento-note-btn"
                  disabled={!quickNote.trim()}
                  onClick={() => void handleSaveNoteToInbox()}
                >
                  <Inbox size={13} />
                  <span>Lưu thành việc</span>
                </button>
                <button
                  type="button"
                  className="bento-note-btn"
                  disabled={!quickNote.trim()}
                  onClick={handleAskAiWithNote}
                >
                  <Sparkles size={13} />
                  <span>Hỏi AI</span>
                </button>
              </div>
            </div>
          </div>
        </motion.section>
      </motion.div>
    </div>
  );
}
