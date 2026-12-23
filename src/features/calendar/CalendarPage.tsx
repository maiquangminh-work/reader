import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { VisibilityMode } from '../../shared/config/appConfig.ts';
import type {
  EventColor,
  HubCalendarEventRecord,
  HubTaskRecord,
} from '../../shared/db/hubDb.ts';
import { useAppStore } from '../../shared/store/useAppStore.ts';
import {
  getLocalTodayKey,
  useTasksStore,
} from '../tasks/useTasksStore.ts';
import { useCalendarStore } from './useCalendarStore.ts';
import './calendar.css';

type CalView = 'month' | 'week' | 'day';
type VisFilter = 'all' | VisibilityMode;

const COLOR_OPTIONS: Array<{ id: EventColor; label: string; hex: string }> = [
  { id: 'rose', label: 'Hồng', hex: '#c85a7c' },
  { id: 'blue', label: 'Xanh dương', hex: '#3d6f8a' },
  { id: 'green', label: 'Xanh lá', hex: '#1d6442' },
  { id: 'amber', label: 'Vàng ấm', hex: '#b57b1b' },
];

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

interface EventModalState {
  editingId?: string;
  taskId?: string;
  title: string;
  description: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  color: EventColor;
  visibility: VisibilityMode;
}

export function CalendarPage() {
  const defaultVisibility = useAppStore((s) => s.defaultVisibility);
  const events = useCalendarStore((s) => s.events);
  const addEvent = useCalendarStore((s) => s.addEvent);
  const updateEvent = useCalendarStore((s) => s.updateEvent);
  const deleteEvent = useCalendarStore((s) => s.deleteEvent);

  const tasks = useTasksStore((s) => s.tasks);

  const [view, setView] = useState<CalView>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [visFilter, setVisFilter] = useState<VisFilter>('all');
  const [modal, setModal] = useState<EventModalState | null>(null);

  const todayKey = getLocalTodayKey();
  const cursorKey = format(cursorDate, 'yyyy-MM-dd');

  const filteredEvents = useMemo(() => {
    return events.filter((e) =>
      visFilter === 'all' ? true : e.visibility === visFilter
    );
  }, [events, visFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, HubCalendarEventRecord[]>();
    for (const evt of filteredEvents) {
      const list = map.get(evt.dateKey) ?? [];
      list.push(evt);
      map.set(evt.dateKey, list);
    }
    return map;
  }, [filteredEvents]);

  const scheduledTaskIds = useMemo(() => {
    return new Set(events.map((e) => e.taskId).filter(Boolean));
  }, [events]);

  const unscheduledTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'done' && !scheduledTaskIds.has(t.id))
      .slice(0, 12);
  }, [tasks, scheduledTaskIds]);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
    const end = endOfWeek(cursorDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorDate]);

  const periodLabel = useMemo(() => {
    if (view === 'month') {
      return format(cursorDate, "MMMM 'năm' yyyy", { locale: vi });
    }
    if (view === 'week') {
      const s = weekDays[0];
      const e = weekDays[6];
      return `${format(s, 'dd/MM')} – ${format(e, 'dd/MM/yyyy')}`;
    }
    return format(cursorDate, "EEEE, dd/MM/yyyy", { locale: vi });
  }, [cursorDate, view, weekDays]);

  const shiftPeriod = (dir: -1 | 1) => {
    setCursorDate((prev) => {
      if (view === 'month') return dir > 0 ? addMonths(prev, 1) : subMonths(prev, 1);
      if (view === 'week') return dir > 0 ? addWeeks(prev, 1) : subWeeks(prev, 1);
      return dir > 0 ? addDays(prev, 1) : subDays(prev, 1);
    });
  };

  const openNewEvent = (dateKey: string) => {
    setModal({
      title: '',
      description: '',
      dateKey,
      startTime: '09:00',
      endTime: '10:00',
      allDay: false,
      color: 'rose',
      visibility: visFilter === 'private' ? 'private' : defaultVisibility,
    });
  };

  const openEditEvent = (evt: HubCalendarEventRecord) => {
    setModal({
      editingId: evt.id,
      taskId: evt.taskId,
      title: evt.title,
      description: evt.description ?? '',
      dateKey: evt.dateKey,
      startTime: evt.startTime,
      endTime: evt.endTime,
      allDay: evt.allDay,
      color: evt.color,
      visibility: evt.visibility,
    });
  };

  const openTimeBlockModal = (task: HubTaskRecord) => {
    setModal({
      taskId: task.id,
      title: task.title,
      description: task.notes ?? '',
      dateKey: task.dueDate ?? cursorKey,
      startTime: '09:00',
      endTime: '10:00',
      allDay: false,
      color: 'blue',
      visibility: task.visibility,
    });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || !modal.title.trim()) return;
    if (modal.editingId) {
      await updateEvent(modal.editingId, {
        title: modal.title.trim(),
        description: modal.description.trim() || undefined,
        dateKey: modal.dateKey,
        startTime: modal.startTime,
        endTime: modal.endTime,
        allDay: modal.allDay,
        color: modal.color,
        visibility: modal.visibility,
      });
    } else {
      await addEvent({
        taskId: modal.taskId,
        title: modal.title.trim(),
        description: modal.description.trim() || undefined,
        dateKey: modal.dateKey,
        startTime: modal.startTime,
        endTime: modal.endTime,
        allDay: modal.allDay,
        color: modal.color,
        visibility: modal.visibility,
      });
    }
    setModal(null);
  };

  const dayEvents = eventsByDate.get(cursorKey) ?? [];

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <div>
            <h1>Lịch &amp; Kế hoạch</h1>
            <p className="home-date">
              Xem theo Ngày / Tuần / Tháng, lịch chung 2 người &amp; xếp Task vào khung giờ (Time Blocking).
            </p>
          </div>

          <button
            type="button"
            className="hub-btn is-primary"
            onClick={() => openNewEvent(cursorKey)}
          >
            <Plus size={15} /> Thêm sự kiện
          </button>
        </header>

        <div className="cal-header-bar">
          <div className="cal-nav-group">
            <button
              type="button"
              className="hub-btn"
              onClick={() => setCursorDate(new Date())}
            >
              Hôm nay
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => shiftPeriod(-1)}
              aria-label="Kỳ trước"
            >
              <ChevronLeft size={18} />
            </button>
            <h2 className="cal-period-label">{periodLabel}</h2>
            <button
              type="button"
              className="icon-btn"
              onClick={() => shiftPeriod(1)}
              aria-label="Kỳ sau"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div className="tasks-vis-filter" role="group" aria-label="Lọc lịch">
              {(
                [
                  ['all', 'Tất cả'],
                  ['shared', 'Chung'],
                  ['private', 'Riêng'],
                ] as Array<[VisFilter, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={visFilter === id ? 'is-active' : ''}
                  onClick={() => setVisFilter(id)}
                >
                  {visFilter === id && (
                    <motion.span
                      layoutId="cal-vis-pill"
                      className="sliding-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    />
                  )}
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="cal-view-switch" role="group" aria-label="Chế độ xem lịch">
              {(
                [
                  ['month', 'Tháng'],
                  ['week', 'Tuần'],
                  ['day', 'Ngày'],
                ] as Array<[CalView, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={view === id ? 'is-active' : ''}
                  onClick={() => setView(id)}
                >
                  {view === id && (
                    <motion.span
                      layoutId="cal-view-pill"
                      className="sliding-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    />
                  )}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="cal-layout">
          <div className="cal-board">
            {view === 'month' && (
              <>
                <div className="cal-weekdays">
                  {WEEKDAYS.map((w) => (
                    <div key={w} className="cal-weekday">
                      {w}
                    </div>
                  ))}
                </div>
                <div className="cal-month-grid">
                  {monthDays.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const evts = eventsByDate.get(key) ?? [];
                    const isOutside = !isSameMonth(day, cursorDate);
                    const isToday = key === todayKey;
                    return (
                      <div
                        key={key}
                        className={`cal-day-cell ${isOutside ? 'is-outside' : ''} ${
                          isToday ? 'is-today' : ''
                        }`}
                        onClick={() => openNewEvent(key)}
                      >
                        <span className="cal-day-num">{format(day, 'd')}</span>
                        {evts.slice(0, 3).map((evt) => (
                          <button
                            key={evt.id}
                            type="button"
                            className={`cal-event-pill color-${evt.color}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditEvent(evt);
                            }}
                            title={`${evt.allDay ? 'Cả ngày' : evt.startTime} · ${evt.title}`}
                          >
                            {evt.allDay ? '' : `${evt.startTime} `}
                            {evt.title}
                          </button>
                        ))}
                        {evts.length > 3 && (
                          <span className="home-recent-meta">+{evts.length - 3} mục</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {view === 'week' && (
              <div className="cal-week-grid">
                {weekDays.map((day) => {
                  const key = format(day, 'yyyy-MM-dd');
                  const evts = eventsByDate.get(key) ?? [];
                  const isToday = key === todayKey;
                  return (
                    <div key={key} className="cal-week-col">
                      <div
                        className={`cal-week-head ${isToday ? 'is-today' : ''}`}
                        onClick={() => {
                          setCursorDate(day);
                          setView('day');
                        }}
                      >
                        {format(day, 'EEE dd/MM', { locale: vi })}
                      </div>
                      <div className="cal-week-body">
                        {evts.map((evt) => (
                          <button
                            key={evt.id}
                            type="button"
                            className={`cal-week-card color-${evt.color}`}
                            onClick={() => openEditEvent(evt)}
                          >
                            <span className="cal-week-time">
                              {evt.allDay ? 'Cả ngày' : `${evt.startTime}–${evt.endTime}`}
                            </span>
                            <span className="cal-week-title">{evt.title}</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          className="link-subtle"
                          onClick={() => openNewEvent(key)}
                        >
                          + Thêm
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {view === 'day' && (
              <div className="cal-day-list">
                {dayEvents.length === 0 ? (
                  <p className="settings-note" style={{ margin: 0 }}>
                    Chưa có sự kiện nào trong ngày {format(cursorDate, 'dd/MM/yyyy')}. Bấm <strong>Thêm sự kiện</strong> hoặc chọn việc ở cột <strong>Time Blocking</strong>.
                  </p>
                ) : (
                  dayEvents.map((evt) => (
                    <div key={evt.id} className="cal-day-row">
                      <span className="cal-day-row-time">
                        {evt.allDay ? 'Cả ngày' : `${evt.startTime} – ${evt.endTime}`}
                      </span>
                      <div className="cal-day-row-main">
                        <div className="cal-day-row-title">{evt.title}</div>
                        {evt.description && (
                          <div className="cal-day-row-desc">{evt.description}</div>
                        )}
                      </div>
                      <span
                        className={`vis-toggle-pill ${
                          evt.visibility === 'shared' ? 'is-shared' : 'is-private'
                        }`}
                      >
                        {evt.visibility === 'shared' ? (
                          <>
                            <Users size={11} /> Chung
                          </>
                        ) : (
                          <>
                            <Lock size={11} /> Riêng
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        className="hub-btn"
                        onClick={() => openEditEvent(evt)}
                      >
                        Sửa
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <aside className="cal-side-panel">
            <h3>
              <CheckSquare size={15} /> Time Blocking (Task)
            </h3>
            <p className="settings-note" style={{ margin: 0 }}>
              Chọn nhanh việc chưa xếp giờ để gắn vào khung giờ cụ thể trên lịch.
            </p>
            {unscheduledTasks.length === 0 ? (
              <p className="settings-note" style={{ margin: 0 }}>
                Tất cả việc đang mở đều đã được xếp lịch hoặc chưa có việc mới.
              </p>
            ) : (
              unscheduledTasks.map((task) => (
                <div key={task.id} className="cal-block-item">
                  <span className="cal-block-title">{task.title}</span>
                  <button
                    type="button"
                    className="hub-btn"
                    style={{ padding: '5px 9px', fontSize: 12 }}
                    onClick={() => openTimeBlockModal(task)}
                  >
                    <Clock size={12} /> Xếp vào lịch
                  </button>
                </div>
              ))
            )}
          </aside>
        </div>

        <AnimatePresence>
        {modal && (
          <motion.div
            className="cmd-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setModal(null)}
          >
            <motion.div
              className="qc-modal"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: 'spring', stiffness: 440, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="qc-header">
                <strong>
                  <CalendarIcon size={15} />
                  {modal.editingId ? 'Chỉnh sửa sự kiện' : 'Thêm sự kiện / Khung giờ'}
                </strong>
                <button
                  type="button"
                  className="icon-btn-sm"
                  onClick={() => setModal(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <form className="qc-form" onSubmit={(e) => void handleSaveModal(e)}>
                <input
                  type="text"
                  className="qc-title-input"
                  value={modal.title}
                  onChange={(e) => setModal({ ...modal, title: e.target.value })}
                  placeholder="Tên sự kiện..."
                  autoFocus
                  required
                />

                <div className="task-details-grid">
                  <label>
                    <span>Ngày</span>
                    <input
                      type="date"
                      value={modal.dateKey}
                      onChange={(e) => setModal({ ...modal, dateKey: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    <span>Bắt đầu</span>
                    <input
                      type="time"
                      disabled={modal.allDay}
                      value={modal.startTime}
                      onChange={(e) => setModal({ ...modal, startTime: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>Kết thúc</span>
                    <input
                      type="time"
                      disabled={modal.allDay}
                      value={modal.endTime}
                      onChange={(e) => setModal({ ...modal, endTime: e.target.value })}
                    />
                  </label>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={modal.allDay}
                    onChange={(e) => setModal({ ...modal, allDay: e.target.checked })}
                  />
                  <span>Sự kiện cả ngày</span>
                </label>

                <textarea
                  className="qc-notes-input"
                  rows={2}
                  value={modal.description}
                  onChange={(e) => setModal({ ...modal, description: e.target.value })}
                  placeholder="Ghi chú địa điểm / nội dung (tùy chọn)..."
                />

                <div className="qc-bottom-row">
                  <div className="qc-controls-left">
                    <div className="cal-color-row">
                      {COLOR_OPTIONS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`cal-color-dot ${
                            modal.color === c.id ? 'is-selected' : ''
                          }`}
                          style={{ backgroundColor: c.hex }}
                          onClick={() => setModal({ ...modal, color: c.id })}
                          title={c.label}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      className={`vis-toggle-pill ${
                        modal.visibility === 'shared' ? 'is-shared' : 'is-private'
                      }`}
                      onClick={() =>
                        setModal({
                          ...modal,
                          visibility:
                            modal.visibility === 'shared' ? 'private' : 'shared',
                        })
                      }
                    >
                      {modal.visibility === 'shared' ? (
                        <>
                          <Users size={12} /> Dùng chung
                        </>
                      ) : (
                        <>
                          <Lock size={12} /> Riêng tư
                        </>
                      )}
                    </button>
                  </div>

                  <div className="qc-actions">
                    {modal.editingId && (
                      <button
                        type="button"
                        className="hub-btn is-danger"
                        onClick={() => {
                          void deleteEvent(modal.editingId!);
                          setModal(null);
                        }}
                      >
                        <Trash2 size={14} /> Xóa
                      </button>
                    )}
                    <button type="submit" className="hub-btn is-primary">
                      Lưu
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </div>
  );
}
