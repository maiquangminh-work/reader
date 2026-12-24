import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { eachDayOfInterval, format, subDays } from 'date-fns';
import {
  Activity,
  CheckCircle2,
  Circle,
  Droplets,
  Flame,
  Moon,
  Plus,
  Scale,
  Smile,
  Trash2,
  User,
} from 'lucide-react';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import { getLocalTodayKey } from '../tasks/useTasksStore.ts';
import { useHabitsStore } from './useHabitsStore.ts';
import './habits.css';

const MOODS: Array<{ value: 1 | 2 | 3 | 4 | 5; emoji: string; label: string }> = [
  { value: 1, emoji: '😫', label: 'Mệt mỏi' },
  { value: 2, emoji: '😕', label: 'Hơi xuống' },
  { value: 3, emoji: '😐', label: 'Bình thường' },
  { value: 4, emoji: '🙂', label: 'Khá vui' },
  { value: 5, emoji: '😄', label: 'Rất tốt' },
];

export function HabitsPage() {
  const activeProfile = useAppStore((s) => s.activeProfile);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const habits = useHabitsStore((s) => s.habits);
  const habitLogs = useHabitsStore((s) => s.habitLogs);
  const healthLogs = useHabitsStore((s) => s.healthLogs);
  const addHabit = useHabitsStore((s) => s.addHabit);
  const toggleHabitLog = useHabitsStore((s) => s.toggleHabitLog);
  const toggleHabitVisibility = useHabitsStore((s) => s.toggleHabitVisibility);
  const deleteHabit = useHabitsStore((s) => s.deleteHabit);
  const saveHealthLog = useHabitsStore((s) => s.saveHealthLog);
  const isCompleted = useHabitsStore((s) => s.isCompleted);
  const computeStreak = useHabitsStore((s) => s.computeStreak);

  const [newHabitTitle, setNewHabitTitle] = useState('');
  const todayKey = getLocalTodayKey();
  const todayHealth = healthLogs[todayKey];

  const visibleHabits = useMemo(
    () => habits.filter((h) => h.visibility === activeProfile),
    [habits, activeProfile]
  );

  const doneTodayCount = useMemo(() => {
    return visibleHabits.filter((h) => isCompleted(h.id, todayKey)).length;
  }, [visibleHabits, habitLogs, isCompleted, todayKey]);

  const heatmapDays = useMemo(() => {
    const end = new Date(`${todayKey}T12:00:00`);
    const start = subDays(end, 69); // 70 days (10 weeks)
    return eachDayOfInterval({ start, end }).map((d) => {
      const key = format(d, 'yyyy-MM-dd');
      const total = visibleHabits.length;
      const done =
        total === 0
          ? 0
          : visibleHabits.filter((h) =>
              habitLogs.some(
                (l) => l.habitId === h.id && l.logDate === key && l.completed
              )
            ).length;
      const ratio = total === 0 ? 0 : done / total;
      const level =
        ratio === 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
      return { key, done, total, level, isToday: key === todayKey };
    });
  }, [visibleHabits, habitLogs, todayKey]);

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newHabitTitle.trim();
    if (!clean) return;
    setNewHabitTitle('');
    await addHabit(clean, { visibility: activeProfile });
  };

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <h1>Thói quen</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="tasks-vis-filter" role="group" aria-label="Chọn người dùng">
              {(
                [
                  ['shared', 'Sophie'],
                  ['private', 'Lawrence'],
                ] as Array<[VisibilityMode, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={activeProfile === id ? 'is-active' : ''}
                  onClick={() => setActiveProfile(id)}
                >
                  {activeProfile === id && (
                    <motion.span
                      layoutId="habits-vis-pill"
                      className="sliding-pill"
                      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                    />
                  )}
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <span className="status-pill is-ok">
              <Activity size={13} />
              <span>
                {doneTodayCount}/{visibleHabits.length}
              </span>
            </span>
          </div>
        </header>

        <div className="habits-grid">
          <section className="hub-card">
            <div className="hub-card-header">
              <h2>Thói quen hôm nay</h2>
            </div>

            <form
              className="home-inline-form"
              style={{ marginBottom: 12 }}
              onSubmit={(e) => void handleAddHabit(e)}
            >
              <input
                type="text"
                value={newHabitTitle}
                onChange={(e) => setNewHabitTitle(e.target.value)}
                placeholder="+ Thêm thói quen mới (ví dụ: Đọc 20 phút, Tập thể dục)..."
              />
              <button type="submit" className="hub-btn is-primary">
                <Plus size={14} /> Thêm
              </button>
            </form>

            {visibleHabits.length === 0 ? (
              <p className="settings-note" style={{ margin: 0 }}>
                Chưa có thói quen nào. Thêm thói quen đầu tiên ở trên để bắt đầu tính chuỗi streak.
              </p>
            ) : (
              <div className="habit-list">
                {visibleHabits.map((h) => {
                  const done = isCompleted(h.id, todayKey);
                  const streak = computeStreak(h.id, todayKey);
                  return (
                    <div key={h.id} className="habit-row">
                      <button
                        type="button"
                        className="icon-btn-sm"
                        onClick={() => void toggleHabitLog(h.id, todayKey)}
                        aria-label={done ? 'Bỏ tick' : 'Hoàn thành hôm nay'}
                      >
                        {done ? (
                          <CheckCircle2 size={20} style={{ color: 'var(--ok-ink)' }} />
                        ) : (
                          <Circle size={20} />
                        )}
                      </button>

                      <span className={`habit-title ${done ? 'is-done' : ''}`}>
                        {h.title}
                      </span>

                      {streak > 0 && (
                        <span className="habit-streak" title="Chuỗi ngày liên tiếp">
                          <Flame size={12} /> {streak}
                        </span>
                      )}

                      <button
                        type="button"
                        className={`vis-toggle-pill ${
                          h.visibility === 'shared' ? 'is-shared' : 'is-private'
                        }`}
                        onClick={() => void toggleHabitVisibility(h.id)}
                        title="Bấm để chuyển giữa Sophie và Lawrence"
                      >
                        <User size={11} />{' '}
                        {h.visibility === 'shared' ? 'Sophie' : 'Lawrence'}
                      </button>

                      <button
                        type="button"
                        className="icon-btn-sm"
                        onClick={() => void deleteHabit(h.id)}
                        title="Xóa thói quen"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <h3 className="home-section-title" style={{ marginBottom: 4 }}>
                Heatmap 70 ngày gần nhất
              </h3>
              <div className="habit-heatmap-grid">
                {heatmapDays.map((d) => (
                  <div
                    key={d.key}
                    className={`heat-cell lvl-${d.level} ${d.isToday ? 'is-today' : ''}`}
                    title={`${d.key}: ${d.done}/${d.total} thói quen`}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="hub-card">
            <div className="hub-card-header">
              <h2>Sức khỏe &amp; Tâm trạng hôm nay</h2>
            </div>

            <div className="wellness-form">
              <div className="wellness-row">
                <span className="wellness-label">
                  <Droplets size={16} /> Nước uống
                </span>
                <div className="wellness-input-group">
                  <button
                    type="button"
                    className="hub-btn"
                    style={{ padding: '5px 9px', fontSize: 12 }}
                    onClick={() =>
                      void saveHealthLog(todayKey, {
                        waterMl: (todayHealth?.waterMl ?? 0) + 250,
                      })
                    }
                  >
                    +250ml
                  </button>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={todayHealth?.waterMl ?? ''}
                    placeholder="0"
                    onChange={(e) =>
                      void saveHealthLog(todayKey, {
                        waterMl: e.target.value ? Number(e.target.value) : 0,
                      })
                    }
                  />
                  <span className="home-recent-meta">ml</span>
                </div>
              </div>

              <div className="wellness-row">
                <span className="wellness-label">
                  <Moon size={16} /> Giờ ngủ
                </span>
                <div className="wellness-input-group">
                  <input
                    type="number"
                    min={0}
                    max={24}
                    step={0.5}
                    value={todayHealth?.sleepHours ?? ''}
                    placeholder="7.5"
                    onChange={(e) =>
                      void saveHealthLog(todayKey, {
                        sleepHours: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                  />
                  <span className="home-recent-meta">giờ</span>
                </div>
              </div>

              <div className="wellness-row">
                <span className="wellness-label">
                  <Activity size={16} /> Tập luyện
                </span>
                <div className="wellness-input-group">
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={todayHealth?.workoutMinutes ?? ''}
                    placeholder="30"
                    onChange={(e) =>
                      void saveHealthLog(todayKey, {
                        workoutMinutes: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                  />
                  <span className="home-recent-meta">phút</span>
                </div>
              </div>

              <div className="wellness-row">
                <span className="wellness-label">
                  <Scale size={16} /> Cân nặng
                </span>
                <div className="wellness-input-group">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={todayHealth?.weightKg ?? ''}
                    placeholder="60.0"
                    onChange={(e) =>
                      void saveHealthLog(todayKey, {
                        weightKg: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                  />
                  <span className="home-recent-meta">kg</span>
                </div>
              </div>

              <div className="wellness-row">
                <span className="wellness-label">
                  <Smile size={16} /> Tâm trạng
                </span>
                <div className="mood-row">
                  {MOODS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      className={`mood-btn ${
                        todayHealth?.mood === m.value ? 'is-selected' : ''
                      }`}
                      onClick={() => void saveHealthLog(todayKey, { mood: m.value })}
                      title={m.label}
                    >
                      {m.emoji}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                className="task-notes-area"
                rows={3}
                value={todayHealth?.note ?? ''}
                onChange={(e) =>
                  void saveHealthLog(todayKey, { note: e.target.value })
                }
                placeholder="Ghi chú sức khỏe / năng lượng hôm nay..."
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
