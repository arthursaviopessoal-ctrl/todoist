"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, CalendarDays, ToggleLeft, ToggleRight, Unlink } from "lucide-react";
import { getAgendaData, disconnectGoogle } from "@/lib/actions/actions";
import { getEventColor, type GoogleCalendarEvent } from "@/lib/google-calendar-utils";
import type { TaskWithTags } from "@/types/database";

const HOUR_HEIGHT = 64; // px per hour
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday first
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function eventTopPx(startISO: string): number {
  const d = new Date(startISO);
  return (d.getHours() + d.getMinutes() / 60) * HOUR_HEIGHT;
}

function eventHeightPx(startISO: string, endISO: string): number {
  const durationMs = new Date(endISO).getTime() - new Date(startISO).getTime();
  const durationHours = durationMs / 3600000;
  return Math.max(durationHours * HOUR_HEIGHT, HOUR_HEIGHT / 4); // min 16px
}

function formatHour(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

function computeColumns(
  items: Array<{ id: string; startMs: number; endMs: number }>
): Map<string, { col: number; totalCols: number }> {
  const sorted = [...items].sort((a, b) => a.startMs - b.startMs);
  const colEndTimes: number[] = [];
  const assignments: Array<{ id: string; col: number; startMs: number; endMs: number }> = [];

  for (const item of sorted) {
    let placed = -1;
    for (let i = 0; i < colEndTimes.length; i++) {
      if (colEndTimes[i] <= item.startMs) {
        placed = i;
        colEndTimes[i] = item.endMs;
        break;
      }
    }
    if (placed === -1) {
      placed = colEndTimes.length;
      colEndTimes.push(item.endMs);
    }
    assignments.push({ ...item, col: placed });
  }

  const result = new Map<string, { col: number; totalCols: number }>();
  for (const a of assignments) {
    let maxCol = a.col;
    for (const b of assignments) {
      if (b.id !== a.id && b.startMs < a.endMs && b.endMs > a.startMs) {
        maxCol = Math.max(maxCol, b.col);
      }
    }
    result.set(a.id, { col: a.col, totalCols: maxCol + 1 });
  }
  return result;
}

interface AgendaViewProps {
  isConnected: boolean;
  initialEvents: GoogleCalendarEvent[];
  initialTasks: TaskWithTags[];
  initialWeekStart: string;
}

export function AgendaView({ isConnected, initialEvents, initialTasks, initialWeekStart }: AgendaViewProps) {
  const [weekStart, setWeekStart] = useState(() => new Date(initialWeekStart));
  const [events, setEvents] = useState<GoogleCalendarEvent[]>(initialEvents);
  const [tasks, setTasks] = useState<TaskWithTags[]>(initialTasks);
  const [showTodoist, setShowTodoist] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<GoogleCalendarEvent | null>(null);
  const [, startTransition] = useTransition();
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Auto-scroll to current time on mount
  useEffect(() => {
    if (scrollRef.current) {
      const currentHour = new Date().getHours();
      const scrollTo = Math.max(0, (currentHour - 2) * HOUR_HEIGHT);
      scrollRef.current.scrollTop = scrollTo;
    }
  }, []);

  function navigateWeek(direction: -1 | 1) {
    const newWeekStart = addDays(weekStart, direction * 7);
    setWeekStart(newWeekStart);
    setIsLoading(true);
    startTransition(async () => {
      const data = await getAgendaData(newWeekStart.toISOString());
      setEvents(data.events);
      setTasks(data.tasks);
      setIsLoading(false);
    });
  }

  function goToToday() {
    const newWeekStart = getMonday(new Date());
    setWeekStart(newWeekStart);
    setIsLoading(true);
    startTransition(async () => {
      const data = await getAgendaData(newWeekStart.toISOString());
      setEvents(data.events);
      setTasks(data.tasks);
      setIsLoading(false);
    });
  }

  // Current time indicator
  const [currentTimeTop, setCurrentTimeTop] = useState(
    (new Date().getHours() + new Date().getMinutes() / 60) * HOUR_HEIGHT
  );
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setCurrentTimeTop((d.getHours() + d.getMinutes() / 60) * HOUR_HEIGHT);
    };
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, []);

  const isCurrentWeek = isSameDay(weekStart, getMonday(new Date()));

  // All-day events
  const allDayEvents = events.filter((e) => !!e.start.date && !e.start.dateTime);
  // Timed events
  const timedEvents = events.filter((e) => !!e.start.dateTime);

  function eventsForDay(day: Date): GoogleCalendarEvent[] {
    return timedEvents.filter((e) => {
      if (!e.start.dateTime) return false;
      return isSameDay(new Date(e.start.dateTime), day);
    });
  }

  function tasksForDay(day: Date): TaskWithTags[] {
    return tasks.filter((t) => {
      if (!t.execution_date || !t.has_time) return false;
      return isSameDay(new Date(t.execution_date), day);
    });
  }

  function allDayEventsForDay(day: Date): GoogleCalendarEvent[] {
    return allDayEvents.filter((e) => {
      if (!e.start.date) return false;
      const start = new Date(e.start.date + "T00:00:00");
      const end = e.end.date ? new Date(e.end.date + "T00:00:00") : start;
      return day >= start && day < end;
    });
  }

  const weekLabel = `${weekStart.toLocaleDateString("pt-BR", { day: "numeric", month: "short" })} – ${addDays(weekStart, 6).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-slate-800 px-6 py-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button onClick={() => navigateWeek(-1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 transition-colors active:scale-[0.98]">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button onClick={() => navigateWeek(1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 transition-colors active:scale-[0.98]">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <span className="text-sm font-medium text-slate-200">{weekLabel}</span>
          {!isCurrentWeek && (
            <button onClick={goToToday} className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-800 transition-colors active:scale-[0.98]">
              Hoje
            </button>
          )}
          {isLoading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" />}
        </div>

        <div className="flex items-center gap-3">
          {/* Todoist overlay toggle */}
          <button
            onClick={() => setShowTodoist((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.98] ${
              showTodoist
                ? "border-emerald-600/50 bg-emerald-600/10 text-emerald-400"
                : "border-slate-700 text-slate-500 hover:text-slate-300"
            }`}
          >
            {showTodoist ? <ToggleRight className="h-3.5 w-3.5" /> : <ToggleLeft className="h-3.5 w-3.5" />}
            Tarefas do Routine
          </button>

          {/* Connect / disconnect Google */}
          {isConnected ? (
            <form action={disconnectGoogle}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-500 hover:text-red-400 hover:border-red-800/40 transition-colors active:scale-[0.98]"
              >
                <Unlink className="h-3.5 w-3.5" />
                Desconectar Google
              </button>
            </form>
          ) : (
            <a
              href="/api/auth/google"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors active:scale-[0.98]"
            >
              <CalendarDays className="h-3.5 w-3.5 text-blue-400" />
              Conectar Google Calendar
            </a>
          )}
        </div>
      </div>

      {/* Day headers */}
      <div className="flex border-b border-slate-800 flex-shrink-0" style={{ paddingLeft: 52 }}>
        {days.map((day, i) => {
          const isToday = isSameDay(day, today);
          const allDay = allDayEventsForDay(day);
          return (
            <div key={i} className="flex-1 min-w-0 border-l border-slate-800 px-1 py-2">
              <div className="flex items-center gap-1.5 px-1">
                <span className={`text-xs font-semibold uppercase tracking-wide ${isToday ? "text-emerald-400" : "text-slate-500"}`}>
                  {day.toLocaleDateString("pt-BR", { weekday: "short" })}
                </span>
                <span className={`text-sm font-bold ${isToday ? "flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white" : "text-slate-300"}`}>
                  {day.getDate()}
                </span>
              </div>
              {/* All-day events */}
              {allDay.map((e) => (
                <div
                  key={e.id}
                  className="mt-0.5 truncate rounded px-1.5 py-0.5 text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: getEventColor(e) + "33", color: getEventColor(e), border: `1px solid ${getEventColor(e)}55` }}
                  onClick={() => setSelectedEvent(e)}
                >
                  {e.summary ?? "(sem título)"}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {/* Calendar body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Scrollable area */}
        <div ref={scrollRef} className="flex flex-1 overflow-y-auto overflow-x-hidden">
          {/* Time labels */}
          <div className="w-13 flex-shrink-0 w-[52px]">
            {HOURS.map((h) => (
              <div
                key={h}
                className="flex items-start justify-end pr-2 text-[10px] text-slate-600 select-none"
                style={{ height: HOUR_HEIGHT }}
              >
                {h !== 0 ? formatHour(h) : ""}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="flex flex-1 min-w-0 relative">
            {days.map((day, dayIdx) => {
              const isToday = isSameDay(day, today);
              const dayEvents = eventsForDay(day);
              const dayTasks = showTodoist ? tasksForDay(day) : [];

              return (
                <div
                  key={dayIdx}
                  className="flex-1 min-w-0 border-l border-slate-800 relative"
                  style={{ height: HOUR_HEIGHT * 24 }}
                >
                  {/* Hour grid lines */}
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="absolute w-full border-t border-slate-800/60"
                      style={{ top: h * HOUR_HEIGHT }}
                    />
                  ))}

                  {/* Current time indicator */}
                  {isToday && (
                    <div
                      className="absolute left-0 right-0 z-10 flex items-center"
                      style={{ top: currentTimeTop }}
                    >
                      <div className="h-2 w-2 rounded-full bg-red-500 -ml-1 flex-shrink-0" />
                      <div className="flex-1 h-px bg-red-500" />
                    </div>
                  )}

                  {/* Google Calendar events */}
                  {(() => {
                    const timedDay = dayEvents.filter(e => e.start.dateTime && e.end.dateTime);
                    const cols = computeColumns(timedDay.map(e => ({
                      id: e.id,
                      startMs: new Date(e.start.dateTime!).getTime(),
                      endMs: new Date(e.end.dateTime!).getTime(),
                    })));
                    return timedDay.map((event) => {
                      const top = eventTopPx(event.start.dateTime!);
                      const height = eventHeightPx(event.start.dateTime!, event.end.dateTime!);
                      const color = getEventColor(event);
                      const { col, totalCols } = cols.get(event.id) ?? { col: 0, totalCols: 1 };
                      const widthPct = 100 / totalCols;
                      const leftPct = col * widthPct;
                      return (
                        <div
                          key={event.id}
                          onClick={() => setSelectedEvent(event)}
                          className="absolute rounded-lg px-1.5 py-1 cursor-pointer overflow-hidden transition-opacity hover:opacity-90 z-10"
                          style={{
                            top,
                            height,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                            backgroundColor: color + "22",
                            borderLeft: `3px solid ${color}`,
                            color,
                          }}
                        >
                          <p className="text-[10px] font-semibold leading-tight truncate">
                            {event.summary ?? "(sem título)"}
                          </p>
                          {height > 30 && (
                            <p className="text-[9px] opacity-70 leading-tight">
                              {new Date(event.start.dateTime!).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          )}
                        </div>
                      );
                    });
                  })()}

                  {/* Todoist tasks overlay */}
                  {(() => {
                    const timedTasks = dayTasks.filter(t => t.execution_date);
                    const taskDuration = 30 * 60 * 1000;
                    const cols = computeColumns(timedTasks.map(t => ({
                      id: t.id,
                      startMs: new Date(t.execution_date!).getTime(),
                      endMs: new Date(t.execution_date!).getTime() + taskDuration,
                    })));
                    return timedTasks.map((task) => {
                      const top = eventTopPx(task.execution_date!);
                      const height = Math.max(HOUR_HEIGHT * 0.5, HOUR_HEIGHT / 4);
                      const color = "#f59e0b";
                      const { col, totalCols } = cols.get(task.id) ?? { col: 0, totalCols: 1 };
                      const widthPct = 100 / totalCols;
                      const leftPct = col * widthPct;
                      return (
                        <div
                          key={task.id}
                          className="absolute rounded-lg px-1.5 py-1 cursor-pointer overflow-hidden transition-opacity hover:opacity-90 z-20"
                          style={{
                            top,
                            height,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                            backgroundColor: color + "33",
                            borderLeft: `3px solid ${color}`,
                            color,
                          }}
                        >
                          <p className="text-[10px] font-semibold leading-tight truncate">
                            ✓ {task.title}
                          </p>
                        </div>
                      );
                    });
                  })()}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Event detail popover */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-3">
              <div
                className="mt-0.5 h-3 w-3 rounded-sm flex-shrink-0"
                style={{ backgroundColor: getEventColor(selectedEvent) }}
              />
              <div className="flex-1">
                <h3 className="font-semibold text-slate-100">
                  {selectedEvent.summary ?? "(sem título)"}
                </h3>
                {selectedEvent.start.dateTime && (
                  <p className="text-sm text-slate-400 mt-1">
                    {new Date(selectedEvent.start.dateTime).toLocaleString("pt-BR", {
                      weekday: "short", day: "numeric", month: "short",
                      hour: "2-digit", minute: "2-digit",
                    })}
                    {selectedEvent.end.dateTime && (
                      <> → {new Date(selectedEvent.end.dateTime).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</>
                    )}
                  </p>
                )}
                {selectedEvent.start.date && (
                  <p className="text-sm text-slate-400 mt-1">
                    Dia inteiro · {new Date(selectedEvent.start.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
                  </p>
                )}
                {selectedEvent.location && (
                  <p className="text-xs text-slate-500 mt-1">📍 {selectedEvent.location}</p>
                )}
                {selectedEvent.description && (
                  <p className="text-xs text-slate-500 mt-2 line-clamp-3">{selectedEvent.description}</p>
                )}
              </div>
              <button onClick={() => setSelectedEvent(null)} className="text-slate-600 hover:text-slate-400 transition-colors">✕</button>
            </div>
            {selectedEvent.htmlLink && (
              <a
                href={selectedEvent.htmlLink}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full text-center rounded-lg border border-blue-800/40 bg-blue-950/20 py-1.5 text-xs text-blue-400 hover:bg-blue-950/40 transition-colors active:scale-[0.98]"
              >
                Abrir no Google Calendar ↗
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
