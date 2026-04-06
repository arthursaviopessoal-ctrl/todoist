"use client";

import { useState, useOptimistic, useTransition } from "react";
import { Plus, CheckCircle2, Clock, Flag } from "lucide-react";
import { TagBadge } from "@/components/ui/TagBadge";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import { TaskEditModal } from "@/components/tasks/TaskEditModal";
import { completeTask } from "@/lib/actions/actions";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface WeekViewProps {
  tasks: TaskWithTags[];
  projects: Project[];
  tags: Tag[];
  overdueTasks?: TaskWithTags[];
}

function getDaysOfWeek() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
}

const priorityColors: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#6b7280",
};

export function WeekView({ tasks, projects, tags, overdueTasks = [] }: WeekViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithTags | null>(null);
  const [, startTransition] = useTransition();
  const days = getDaysOfWeek();

  const [optimisticTasks, removeOptimisticTask] = useOptimistic(
    tasks,
    (state: TaskWithTags[], completedId: string) =>
      state.filter((t) => t.id !== completedId)
  );

  function handleComplete(id: string) {
    startTransition(async () => {
      removeOptimisticTask(id);
      await completeTask(id);
    });
  }

  function tasksForDay(day: Date) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).toISOString();
    const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).toISOString();
    return optimisticTasks.filter(
      (t) => t.execution_date && t.execution_date >= start && t.execution_date < end
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Esta semana</h2>
          <p className="text-sm text-zinc-500">Próximos 7 dias</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600/20 px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Nova tarefa
        </button>
      </div>

      <div className="flex-1 overflow-x-auto px-6 py-4">
        <div className="flex gap-3 min-w-max">
          {/* Atrasados column */}
          {overdueTasks.length > 0 && (
            <div className="flex w-60 flex-shrink-0 flex-col rounded-xl border border-red-900/60 bg-red-950/20">
              <div className="flex items-center gap-2 border-b border-red-900/60 px-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-red-500">Atrasados</p>
                  <p className="text-sm font-medium text-red-400">{overdueTasks.length} tarefa{overdueTasks.length !== 1 ? "s" : ""}</p>
                </div>
                <span className="ml-auto text-xs text-red-700 bg-red-950 rounded-full px-1.5 py-0.5">
                  {overdueTasks.length}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-2 overflow-y-auto max-h-[60vh]">
                {overdueTasks.map((task) => (
                  <div
                    key={task.id}
                    className="relative rounded-lg border border-red-900/40 bg-zinc-900 p-2.5 hover:border-red-800/60 transition-colors cursor-pointer"
                    onClick={() => setEditingTask(task)}
                  >
                    <div className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-red-500" />
                    <div className="flex items-start gap-2 pl-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleComplete(task.id); }}
                        className="mt-0.5 flex-shrink-0 text-zinc-600 hover:text-emerald-400 transition-colors active:scale-[0.98]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-200 leading-snug">{task.title}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {task.execution_date && (
                            <span className="text-xs text-red-500">
                              {task.execution_date.slice(0, 10).split("-").reverse().join("/")}
                            </span>
                          )}
                          {task.tags.slice(0, 1).map((tag) => (
                            <TagBadge key={tag.id} name={tag.name} color={tag.color} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {days.map((day) => {
            const dayTasks = tasksForDay(day);
            const isToday = day.getTime() === today.getTime();

            return (
              <div
                key={day.toISOString()}
                className={[
                  "flex w-60 flex-shrink-0 flex-col rounded-xl border bg-zinc-900/40",
                  isToday ? "border-emerald-700/50" : "border-zinc-800",
                ].join(" ")}
              >
                <div
                  className={[
                    "flex items-center gap-2 border-b px-3 py-2.5",
                    isToday ? "border-emerald-700/50" : "border-zinc-800",
                  ].join(" ")}
                >
                  <div>
                    <p
                      className={`text-xs font-semibold uppercase tracking-wide ${
                        isToday ? "text-emerald-400" : "text-zinc-500"
                      }`}
                    >
                      {day.toLocaleDateString("pt-BR", { weekday: "short" })}
                    </p>
                    <p className={`text-sm font-medium ${isToday ? "text-emerald-300" : "text-zinc-300"}`}>
                      {day.getDate()} de{" "}
                      {day.toLocaleDateString("pt-BR", { month: "short" })}
                    </p>
                  </div>
                  <span className="ml-auto text-xs text-zinc-600 bg-zinc-800 rounded-full px-1.5 py-0.5">
                    {dayTasks.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-1.5 p-2 overflow-y-auto max-h-[60vh]">
                  {dayTasks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-zinc-700">Livre</p>
                  ) : (
                    dayTasks.map((task) => (
                      <div
                        key={task.id}
                        className="relative rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 hover:border-zinc-700 transition-colors cursor-pointer"
                        onClick={() => setEditingTask(task)}
                      >
                        <div className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-current"
                          style={{ backgroundColor: priorityColors[task.priority_level] ?? "#6b7280" }}
                        />
                        <div className="flex items-start gap-2 pl-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleComplete(task.id); }}
                            className="mt-0.5 flex-shrink-0 text-zinc-600 hover:text-emerald-400 transition-colors active:scale-[0.98]"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-200 leading-snug">{task.title}</p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {task.has_time && task.execution_date && task.execution_date.includes("T") && (
                                <span className="flex items-center gap-0.5 text-xs text-zinc-600">
                                  <Clock className="h-2.5 w-2.5" />
                                  {task.execution_date.split("T")[1].slice(0, 5)}
                                </span>
                              )}
                              {task.tags.slice(0, 2).map((tag) => (
                                <TagBadge key={tag.id} name={tag.name} color={tag.color} />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showModal && (
        <AddTaskModal
          projects={projects}
          tags={tags}
          onClose={() => setShowModal(false)}
        />
      )}

      {editingTask && (
        <TaskEditModal
          task={editingTask}
          projects={projects}
          tags={tags}
          onClose={() => setEditingTask(null)}
        />
      )}
    </div>
  );
}
