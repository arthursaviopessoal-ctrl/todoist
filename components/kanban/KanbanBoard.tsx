"use client";

import { useState, useOptimistic, useTransition } from "react";
import { DragDropContext, Droppable, type DropResult } from "@hello-pangea/dnd";
import { Plus, SlidersHorizontal, Timer } from "lucide-react";
import { TaskCard } from "./TaskCard";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import { TaskEditModal } from "@/components/tasks/TaskEditModal";
import { completeTask } from "@/lib/actions/actions";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface KanbanBoardProps {
  initialTasks: TaskWithTags[];
  projects: Project[];
  tags: Tag[];
}

type FilterMode = "none" | "project" | "date" | "p1" | "p2" | "p3";

const COLUMN_ORDER = [
  "Sucesso Extremo",
  "Lista do Sucesso",
  "Trabalho Criativo",
  "Trabalho Operacional",
  "Faço depois",
];

function groupByTag(tasks: TaskWithTags[]) {
  const groups: Record<string, { label: string; color: string; tasks: TaskWithTags[] }> = {
    untagged: { label: "Sem tag", color: "#475569", tasks: [] },
  };

  for (const task of tasks) {
    if (task.tags.length === 0) {
      groups.untagged.tasks.push(task);
    } else {
      const tag = task.tags[0];
      if (!groups[tag.id]) {
        groups[tag.id] = { label: tag.name, color: tag.color, tasks: [] };
      }
      groups[tag.id].tasks.push(task);
    }
  }

  const entries = Object.entries(groups).filter(([, g]) => g.tasks.length > 0);

  entries.sort(([idA, a], [idB, b]) => {
    if (idA === "untagged") return 1;
    if (idB === "untagged") return -1;
    const iA = COLUMN_ORDER.indexOf(a.label);
    const iB = COLUMN_ORDER.indexOf(b.label);
    if (iA === -1 && iB === -1) return a.label.localeCompare(b.label);
    if (iA === -1) return 1;
    if (iB === -1) return -1;
    return iA - iB;
  });

  return entries;
}

/** Within each kanban column, sort tasks by the active filter */
function sortTasksInColumn(tasks: TaskWithTags[], filter: FilterMode): TaskWithTags[] {
  if (filter === "project") {
    return [...tasks].sort((a, b) => {
      const pa = a.project?.name ?? "";
      const pb = b.project?.name ?? "";
      return pa.localeCompare(pb);
    });
  }
  if (filter === "date") {
    return [...tasks].sort((a, b) => {
      if (!a.execution_date && !b.execution_date) return 0;
      if (!a.execution_date) return 1;
      if (!b.execution_date) return -1;
      return a.execution_date.localeCompare(b.execution_date);
    });
  }
  return tasks;
}

/** Filter tasks by priority */
function filterByPriority(tasks: TaskWithTags[], filter: FilterMode): TaskWithTags[] {
  if (filter === "p1") return tasks.filter((t) => t.priority_level === 1);
  if (filter === "p2") return tasks.filter((t) => t.priority_level === 2);
  if (filter === "p3") return tasks.filter((t) => t.priority_level === 3);
  return tasks;
}

const FILTER_LABELS: Record<FilterMode, string> = {
  none: "Sem filtro",
  project: "Projeto",
  date: "Data",
  p1: "P1 — Urgente",
  p2: "P2 — Alta",
  p3: "P3 — Média",
};

const FILTER_OPTIONS: FilterMode[] = ["none", "project", "date", "p1", "p2", "p3"];

export function KanbanBoard({ initialTasks, projects, tags }: KanbanBoardProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithTags | null>(null);
  const [filter, setFilter] = useState<FilterMode>("none");
  const [showFilters, setShowFilters] = useState(false);
  const [, startTransition] = useTransition();

  const [optimisticTasks, removeOptimisticTask] = useOptimistic(
    initialTasks,
    (state: TaskWithTags[], completedId: string) =>
      state.filter((t) => t.id !== completedId)
  );

  function handleComplete(id: string) {
    startTransition(async () => {
      removeOptimisticTask(id);
      await completeTask(id);
    });
  }

  function handleDragEnd(result: DropResult) {
    if (!result.destination) return;
  }

  // Split in-progress tasks into their own lane; rest grouped by tag
  const inProgressTasks = optimisticTasks.filter((t) => t.is_in_progress);
  const regularTasks = optimisticTasks.filter((t) => !t.is_in_progress);

  const filteredTasks = filterByPriority(regularTasks, filter);
  const groups = groupByTag(filteredTasks).map(([laneId, group]) => [
    laneId,
    { ...group, tasks: sortTasksInColumn(group.tasks, filter) },
  ] as [string, { label: string; color: string; tasks: TaskWithTags[] }]);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Tarefas do dia</h2>
          <p className="text-sm text-zinc-500">
            {new Date().toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter picker */}
          <div className="relative">
            <button
              onClick={() => setShowFilters((o) => !o)}
              className={[
                "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors active:scale-[0.98]",
                filter !== "none"
                  ? "border-emerald-600 bg-emerald-600/20 text-emerald-400"
                  : "border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200",
              ].join(" ")}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {filter !== "none" ? FILTER_LABELS[filter] : "Filtrar"}
            </button>

            {showFilters && (
              <div className="absolute right-0 top-full mt-1 z-30 w-48 rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl py-1">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => { setFilter(opt); setShowFilters(false); }}
                    className={[
                      "flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors",
                      filter === opt
                        ? "bg-emerald-600/20 text-emerald-400"
                        : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200",
                    ].join(" ")}
                  >
                    {filter === opt && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                    {FILTER_LABELS[opt]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600/20 px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Nova tarefa
          </button>
        </div>
      </div>

      {/* Kanban lanes */}
      <div className="flex-1 overflow-x-auto px-6 py-4" onClick={() => showFilters && setShowFilters(false)}>
        {optimisticTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="text-4xl mb-3">✅</div>
            <p className="text-zinc-400 font-medium">Tudo em dia!</p>
            <p className="text-sm text-zinc-600 mt-1">Nenhuma tarefa para hoje.</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <p className="text-zinc-500">Nenhuma tarefa com este filtro.</p>
          </div>
        ) : (
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex gap-4 h-full min-h-[400px]">
              {inProgressTasks.length > 0 && (
                <div className="flex w-72 flex-shrink-0 flex-col rounded-xl border border-amber-700/50 bg-amber-950/20">
                  <div className="flex items-center gap-2 border-b border-amber-700/50 px-3 py-2.5">
                    <Timer className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
                    <span className="text-sm font-medium text-amber-400 truncate">Em execução</span>
                    <span className="ml-auto text-xs text-amber-600 bg-amber-950 rounded-full px-1.5 py-0.5">
                      {inProgressTasks.length}
                    </span>
                  </div>
                  <Droppable droppableId="__in_progress__" isDropDisabled>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className="flex flex-1 flex-col gap-2 p-2 overflow-y-auto"
                      >
                        {inProgressTasks.map((task, idx) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            index={idx}
                            onComplete={handleComplete}
                            onEdit={setEditingTask}
                          />
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              )}
              {groups.map(([laneId, group]) => (
                <div
                  key={laneId}
                  className="flex w-72 flex-shrink-0 flex-col rounded-xl border border-zinc-800 bg-zinc-900/40"
                >
                  <div className="flex items-center gap-2 border-b border-zinc-800 px-3 py-2.5">
                    <span
                      className="h-2 w-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: group.color }}
                    />
                    <span className="text-sm font-medium text-zinc-300 truncate">
                      {group.label}
                    </span>
                    <span className="ml-auto text-xs text-zinc-600 bg-zinc-800 rounded-full px-1.5 py-0.5">
                      {group.tasks.length}
                    </span>
                  </div>

                  <Droppable droppableId={laneId}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={[
                          "flex flex-1 flex-col gap-2 p-2 overflow-y-auto transition-colors",
                          snapshot.isDraggingOver ? "bg-emerald-950/20" : "",
                        ].join(" ")}
                      >
                        {group.tasks.map((task, idx) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            index={idx}
                            onComplete={handleComplete}
                            onEdit={setEditingTask}
                          />
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              ))}
            </div>
          </DragDropContext>
        )}
      </div>

      {showAddModal && (
        <AddTaskModal
          projects={projects}
          tags={tags}
          onClose={() => setShowAddModal(false)}
          defaultDate={new Date().toISOString().slice(0, 10)}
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
