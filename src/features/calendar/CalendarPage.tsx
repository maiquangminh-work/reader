import { useMemo, useRef, useState } from 'react';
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
  GripVertical,
  Plus,
  Trash2,
  User,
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

const COLOR_OPTIONS: Array<{ id: EventColor; label: string; hex: string }> = [
  { id: 'rose', label: 'Hồng', hex: '#c85a7c' },
  { id: 'blue', label: 'Xanh dương', hex: '#3d6f8a' },
  { id: 'green', label: 'Xanh lá', hex: '#1d6442' },
  { id: 'amber', label: 'Vàng ấm', hex: '#b57b1b' },
];

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const DAY_HOURS = Array.from({ length: 18 }, (_, i) => i + 6);
const HOUR_HEIGHT = 52;
const DAY_START_MIN = 6 * 60;
const DAY_END_MIN = 23 * 60 + 59;
const TASK_MIME = 'application/x-amore-task';
const EVENT_MIME = 'application/x-amore-event';

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map((v) => Number.parseInt(v, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
  return h * 60 + m;
}

function minutesToTime(total: number): string {
  const clamped = Math.max(0, Math.min(DAY_END_MIN, total));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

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
  const activeProfile = useAppStore((s) => s.activeProfile);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const events = useCalendarStore((s) => s.events);
  const addEvent = useCalendarStore((s) => s.addEvent);
  const updateEvent = useCalendarStore((s) => s.updateEvent);
  const deleteEvent = useCalendarStore((s) => s.deleteEvent);
  const scheduleTaskOnCalendar = useCalendarStore((s) => s.scheduleTaskOnCalendar);

  const tasks = useTasksStore((s) => s.tasks);

  const [view, setView] = useState<CalView>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [modal, setModal] = useState<EventModalState | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [resizePreview, setResizePreview] = useState<{
    eventId: string;
    endMinutes: number;
  } | null>(null);
  const didResizeRef = useRef(false);
  const [resizeState, setResizeState] = useState<{
    eventId: string;
    startY: number;
    startMinutes: number;
    baseEndMinutes: number;
  } | null>(null);

  const todayKey = getLocalTodayKey();
  const cursorKey = format(cursorDate, 'yyyy-MM-dd');

  const filteredEvents = useMemo(() => {
    return events.filter((e) => e.visibility === activeProfile);
  }, [events, activeProfile]);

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
      .filter(
        (t) =>
          t.visibility === activeProfile &&
          t.status !== 'done' &&
          !scheduledTaskIds.has(t.id)
      )
      .slice(0, 12);
  }, [tasks, scheduledTaskIds, activeProfile]);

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

  const openNewEvent = (dateKey: string, startTime = '09:00', endTime = '10:00') => {
    setModal({
      title: '',
      description: '',
      dateKey,
      startTime,
      endTime,
      allDay: false,
      color: activeProfile === 'private' ? 'blue' : 'rose',
      visibility: activeProfile,
    });
  };

  const handleDateDrop = async (
    e: React.DragEvent,
    targetDateKey: string,
    targetHour?: number
  ) => {
    e.preventDefault();
    setDropTargetKey(null);
    const taskId = e.dataTransfer.getData(TASK_MIME);
    const eventId = e.dataTransfer.getData(EVENT_MIME);

    if (taskId) {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;
      const startH = targetHour ?? 9;
      const startTime = `${String(startH).padStart(2, '0')}:00`;
      const endTime = minutesToTime((startH + 1) * 60);
      await scheduleTaskOnCalendar(task, targetDateKey, startTime, endTime);
      return;
    }

    if (eventId) {
      const evt = events.find((item) => item.id === eventId);
      if (!evt) return;
      if (targetHour !== undefined && !evt.allDay) {
        const duration = Math.max(
          30,
          timeToMinutes(evt.endTime) - timeToMinutes(evt.startTime)
        );
        const nextStart = targetHour * 60;
        const nextEnd = Math.min(DAY_END_MIN, nextStart + duration);
        await updateEvent(evt.id, {
          dateKey: targetDateKey,
          startTime: minutesToTime(nextStart),
          endTime: minutesToTime(nextEnd),
        });
      } else {
        await updateEvent(evt.id, { dateKey: targetDateKey });
      }
    }
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    evt: HubCalendarEventRecord
  ) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const startMinutes = timeToMinutes(evt.startTime);
    const baseEndMinutes = Math.max(startMinutes + 30, timeToMinutes(evt.endTime));
    setResizeState({
      eventId: evt.id,
      startY: e.clientY,
      startMinutes,
      baseEndMinutes,
    });
    setResizePreview({ eventId: evt.id, endMinutes: baseEndMinutes });
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeState) return;
    e.stopPropagation();
    const deltaY = e.clientY - resizeState.startY;
    const stepDelta = Math.round((deltaY / HOUR_HEIGHT) * 2) * 30;
    const nextEnd = Math.max(
      resizeState.startMinutes + 30,
      Math.min(DAY_END_MIN, resizeState.baseEndMinutes + stepDelta)
    );
    setResizePreview({ eventId: resizeState.eventId, endMinutes: nextEnd });
  };

  const finishResize = (
    e: React.PointerEvent<HTMLDivElement>,
    commit: boolean
  ) => {
    if (!resizeState) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalEnd =
      resizePreview && resizePreview.eventId === resizeState.eventId
        ? resizePreview.endMinutes
        : resizeState.baseEndMinutes;
    const eventId = resizeState.eventId;
    setResizeState(null);
    setResizePreview(null);
    if (commit) {
      didResizeRef.current = true;
      window.setTimeout(() => {
        didResizeRef.current = false;
      }, 220);
      void updateEvent(eventId, { endTime: minutesToTime(finalEnd) });
    }
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    finishResize(e, true);
  };

  const handleResizePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    finishResize(e, false);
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
  const dayAllDayEvents = dayEvents.filter((evt) => evt.allDay);
  const dayTimedEvents = dayEvents.filter((evt) => !evt.allDay);

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <h1>Lịch</h1>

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
            <div className="tasks-vis-filter" role="group" aria-label="Lọc lịch theo người">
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
                      layoutId="cal-vis-pill"
                      className="sliding-pill"
                      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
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
                      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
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
                        } ${dropTargetKey === key ? 'is-drop-target' : ''}`}
                        onClick={() => openNewEvent(key)}
                        onDragOver={(e) => {
                          if (
                            e.dataTransfer.types.includes(TASK_MIME) ||
                            e.dataTransfer.types.includes(EVENT_MIME)
                          ) {
                            e.preventDefault();
                            setDropTargetKey(key);
                          }
                        }}
                        onDragLeave={() => {
                          if (dropTargetKey === key) setDropTargetKey(null);
                        }}
                        onDrop={(e) => void handleDateDrop(e, key)}
                      >
                        <span className="cal-day-num">{format(day, 'd')}</span>
                        {evts.slice(0, 3).map((evt) => (
                          <button
                            key={evt.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              e.dataTransfer.setData(EVENT_MIME, evt.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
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
                    <div
                      key={key}
                      className={`cal-week-col ${
                        dropTargetKey === key ? 'is-drop-target' : ''
                      }`}
                      onDragOver={(e) => {
                        if (
                          e.dataTransfer.types.includes(TASK_MIME) ||
                          e.dataTransfer.types.includes(EVENT_MIME)
                        ) {
                          e.preventDefault();
                          setDropTargetKey(key);
                        }
                      }}
                      onDragLeave={() => {
                        if (dropTargetKey === key) setDropTargetKey(null);
                      }}
                      onDrop={(e) => void handleDateDrop(e, key)}
                    >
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
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              e.dataTransfer.setData(EVENT_MIME, evt.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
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
              <div className="cal-day-schedule">
                {dayAllDayEvents.length > 0 && (
                  <div className="cal-allday-strip">
                    <span className="cal-allday-label">Cả ngày</span>
                    <div className="cal-allday-list">
                      {dayAllDayEvents.map((evt) => (
                        <button
                          key={evt.id}
                          type="button"
                          className={`cal-event-pill color-${evt.color}`}
                          onClick={() => openEditEvent(evt)}
                        >
                          {evt.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="cal-day-grid-wrap">
                  {DAY_HOURS.map((hour) => {
                    const slotKey = `${cursorKey}:${hour}`;
                    const hourLabel = `${String(hour).padStart(2, '0')}:00`;
                    const nextLabel = minutesToTime((hour + 1) * 60);
                    return (
                      <div
                        key={hour}
                        className={`cal-hour-row ${
                          dropTargetKey === slotKey ? 'is-drop-target' : ''
                        }`}
                        onClick={() => openNewEvent(cursorKey, hourLabel, nextLabel)}
                        onDragOver={(e) => {
                          if (
                            e.dataTransfer.types.includes(TASK_MIME) ||
                            e.dataTransfer.types.includes(EVENT_MIME)
                          ) {
                            e.preventDefault();
                            setDropTargetKey(slotKey);
                          }
                        }}
                        onDragLeave={(e) => {
                          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                          if (dropTargetKey === slotKey) setDropTargetKey(null);
                        }}
                        onDrop={(e) => void handleDateDrop(e, cursorKey, hour)}
                      >
                        <span className="cal-hour-label">{hourLabel}</span>
                        <div className="cal-hour-lane" />
                      </div>
                    );
                  })}

                  <div className="cal-timed-layer">
                    {(() => {
                      const positioned = dayTimedEvents
                        .map((evt) => {
                          const rawStart = timeToMinutes(evt.startTime);
                          const effectiveEnd =
                            resizePreview?.eventId === evt.id
                              ? resizePreview.endMinutes
                              : timeToMinutes(evt.endTime);
                          if (effectiveEnd <= DAY_START_MIN) return null;
                          const visibleStart = Math.max(DAY_START_MIN, rawStart);
                          const visibleDuration = Math.max(30, effectiveEnd - visibleStart);
                          return {
                            evt,
                            visibleStart,
                            visibleEnd: visibleStart + visibleDuration,
                            visibleDuration,
                            effectiveEnd,
                          };
                        })
                        .filter((item): item is NonNullable<typeof item> => item !== null)
                        .sort((a, b) => a.visibleStart - b.visibleStart || b.visibleEnd - a.visibleEnd);

                      const colEnds: number[] = [];
                      const laidOut = positioned.map((item) => {
                        let col = colEnds.findIndex((end) => end <= item.visibleStart);
                        if (col === -1) {
                          col = colEnds.length;
                          colEnds.push(item.visibleEnd);
                        } else {
                          colEnds[col] = item.visibleEnd;
                        }
                        return { ...item, col };
                      });
                      const totalCols = Math.max(1, colEnds.length);

                      return laidOut.map(({ evt, visibleStart, visibleDuration, effectiveEnd, col }) => {
                        const topPx = ((visibleStart - DAY_START_MIN) / 60) * HOUR_HEIGHT;
                        const heightPx = Math.max(26, (visibleDuration / 60) * HOUR_HEIGHT);
                        const displayEnd = minutesToTime(effectiveEnd);
                        const colWidth = 100 / totalCols;

                        return (
                          <div
                            key={evt.id}
                            draggable={resizeState === null}
                            onDragStart={(e) => {
                              if (resizeState !== null) {
                                e.preventDefault();
                                return;
                              }
                              e.stopPropagation();
                              e.dataTransfer.setData(EVENT_MIME, evt.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            className={`cal-timed-event color-${evt.color}`}
                            style={{
                              top: `${topPx}px`,
                              height: `${heightPx}px`,
                              left: `calc(${col * colWidth}% + 2px)`,
                              width: `calc(${colWidth}% - 4px)`,
                              right: 'auto',
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (didResizeRef.current) return;
                              openEditEvent(evt);
                            }}
                          >
                            <div className="cal-timed-event-head">
                              <span className="cal-timed-title">{evt.title}</span>
                              <span className="cal-timed-time">
                                {evt.startTime} – {displayEnd}
                              </span>
                            </div>
                            {evt.description && heightPx >= 50 && (
                              <div className="cal-timed-desc">{evt.description}</div>
                            )}
                            <div
                              className="cal-resize-handle"
                              role="separator"
                              aria-orientation="horizontal"
                              aria-label="Kéo để đổi thời lượng"
                              onPointerDown={(e) => handleResizePointerDown(e, evt)}
                              onPointerMove={handleResizePointerMove}
                              onPointerUp={handleResizePointerUp}
                              onPointerCancel={handleResizePointerCancel}
                              onLostPointerCapture={handleResizePointerCancel}
                              onClick={(e) => e.stopPropagation()}
                              title="Kéo để đổi thời lượng"
                            />
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>

          <aside className="cal-side-panel">
            <h3>
              <CheckSquare size={15} /> Time Blocking (Task)
            </h3>
            <p className="settings-note" style={{ margin: 0 }}>
              Kéo thả trực tiếp vào ô lịch hoặc bấm Xếp vào lịch.
            </p>
            {unscheduledTasks.length === 0 ? (
              <p className="settings-note" style={{ margin: 0 }}>
                Tất cả việc đang mở đều đã được xếp lịch hoặc chưa có việc mới.
              </p>
            ) : (
              unscheduledTasks.map((task) => (
                <div
                  key={task.id}
                  className="cal-block-item is-draggable"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(TASK_MIME, task.id);
                    e.dataTransfer.effectAllowed = 'copyMove';
                  }}
                >
                  <div className="cal-block-head">
                    <GripVertical size={13} className="cal-block-grip" aria-hidden="true" />
                    <span className="cal-block-title">{task.title}</span>
                  </div>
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
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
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
                      <User size={12} />{' '}
                      {modal.visibility === 'shared' ? 'Sophie' : 'Lawrence'}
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
