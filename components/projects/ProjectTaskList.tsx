"use client";

import { useOptimistic, useTransition, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Flag,
  Circle,
  AlertCircle,
  CheckCheck,
  ListTodo,
  Zap,
  Plus,
  Pencil,
  Repeat2,
} from "lucide-react";
import { TagBadge } from "@/components/ui/TagBadge";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import { TaskEditModal } from "@/components/tasks/TaskEditModal";
import { EditProjectModal } from "@/components/projects/EditProjectModal";
import { completeTask, uncompleteTask } from "@/lib/actions/actions";
import { useUndoRedo } from "@/contexts/UndoRedoContext";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface ProjectTaskListProps {
  tasks: TaskWithTags[];
  project: Project;
  allProjects: Project[];
  tags: Tag[];
}

const priorityColors: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#6b7280",
};

const priorityLabel: Record<number, string> = {
  1: "P1 — Urgente",
  2: "P2",
  3: "P3",
  4: "P4",
};

function buildStats(tasks: TaskWithTags[]) {
  const now = new Date();
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);

  const total = tasks.length;
  const pending = tasks.filter((t) => !t.is_completed).length;
  const doneThisWeek = tasks.filter((t) => {
    if (!t.is_completed || !t.execution_date) return false;
    const d = new Date(t.execution_date);
    return d >= weekStart && d < weekEnd;
  }).length;
  const overdue = tasks.filter((t) => {
    if (t.is_completed || !t.execution_date) return false;
    return new Date(t.execution_date) < now;
  }).length;
  const highPriority = tasks.filter((t) => !t.is_completed && t.priority_level <= 2).length;

  return { total, pending, doneThisWeek, overdue, highPriority };
}

export function ProjectTaskList({ tasks, project, allProjects, tags }: ProjectTaskListProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithTags | null>(null);
  const [editingProject, setEditingProject] = useState(false);
  const [, startTransition] = useTransition();
  const { push: pushUndo } = useUndoRedo();

  const [optimisticTasks, applyOptimistic] = useOptimistic(
    tasks,
    (state: TaskWithTags[], { id, completed }: { id: string; completed: boolean }) =>
      state.map((t) => (t.id === id ? { ...t, is_completed: completed } : t))
  );

  function handleToggle(task: TaskWithTags) {
    const willComplete = !task.is_completed;
    startTransition(async () => {
      applyOptimistic({ id: task.id, completed: willComplete });
      if (task.is_completed) {
        await uncompleteTask(task.id);
        pushUndo({
          label: `Desmarcar "${task.title}"`,
          undo: async () => { await completeTask(task.id); },
          redo: async () => { await uncompleteTask(task.id); },
        });
      } else {
        await completeTask(task.id);
        pushUndo({
          label: `Concluir "${task.title}"`,
          undo: async () => { await uncompleteTask(task.id); },
          redo: async () => { await completeTask(task.id); },
        });
      }
    });
  }

  const stats = buildStats(optimisticTasks);

  const statCards = [
    { label: "Total", value: stats.total, icon: ListTodo, color: "text-zinc-300" },
    { label: "Feitas esta semana", value: stats.doneThisWeek, icon: CheckCheck, color: "text-emerald-400" },
    { label: "A fazer", value: stats.pending, icon: Circle, color: "text-blue-400" },
    { label: "Em atraso", value: stats.overdue, icon: AlertCircle, color: "text-red-400" },
    { label: "Alta prioridade", value: stats.highPriority, icon: Zap, color: "text-amber-400" },
  ];

  // Hide orphaned recurring children (legacy behavior) — only show root recurring tasks
  const visibleTasks = optimisticTasks.filter((t) => !t.recurrence_parent_id);
  const pending = visibleTasks.filter((t) => !t.is_completed);
  const completed = visibleTasks.filter((t) => t.is_completed);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className="h-3 w-3 rounded-full flex-shrink-0"
            style={{ backgroundColor: project.color }}
          />
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">{project.name}</h2>
            <p className="text-sm text-zinc-500">{stats.total} tarefas no total</p>
          </div>
          <button
            onClick={() => setEditingProject(true)}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors active:scale-[0.98]"
            title="Editar projeto"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600/20 px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Nova tarefa
        </button>
      </div>

      {/* Mini Dashboard */}
      <div className="grid grid-cols-5 gap-3 border-b border-zinc-800 px-6 py-4">
        {statCards.map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3"
          >
            <div className="flex items-center gap-1.5">
              <Icon className={`h-3.5 w-3.5 ${color}`} />
              <span className="text-xs text-zinc-500">{label}</span>
            </div>
            <span className={`text-2xl font-bold ${color}`}>{value}</span>
          </div>
        ))}
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-6">
        {/* Pending */}
        {pending.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              A fazer ({pending.length})
            </h3>
            <div className="flex flex-col gap-1.5">
              {pending.map((task) => (
                <TaskRow key={task.id} task={task} onToggle={handleToggle} onEdit={setEditingTask} />
              ))}
            </div>
          </section>
        )}

        {/* Completed */}
        {completed.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Concluídas ({completed.length})
            </h3>
            <div className="flex flex-col gap-1.5 opacity-50">
              {completed.map((task) => (
                <TaskRow key={task.id} task={task} onToggle={handleToggle} onEdit={setEditingTask} />
              ))}
            </div>
          </section>
        )}

        {optimisticTasks.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <p className="text-zinc-500">Nenhuma tarefa neste projeto.</p>
          </div>
        )}
      </div>

      {showModal && (
        <AddTaskModal
          projects={allProjects}
          tags={tags}
          onClose={() => setShowModal(false)}
          defaultProjectId={project.id}
        />
      )}

      {editingTask && (
        <TaskEditModal
          task={editingTask}
          projects={allProjects}
          tags={tags}
          onClose={() => setEditingTask(null)}
        />
      )}

      {editingProject && (
        <EditProjectModal
          project={project}
          onClose={() => setEditingProject(false)}
        />
      )}
    </div>
  );
}

function TaskRow({
  task,
  onToggle,
  onEdit,
}: {
  task: TaskWithTags;
  onToggle: (t: TaskWithTags) => void;
  onEdit: (t: TaskWithTags) => void;
}) {
  const now = new Date();
  const isOverdue =
    !task.is_completed &&
    task.execution_date &&
    (task.has_time
      ? new Date(task.execution_date) < now
      : task.execution_date.slice(0, 10) < now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));

  const priorityColor = priorityColors[task.priority_level] ?? "#6b7280";

  return (
    <div
      onClick={() => onEdit(task)}
      className={[
        "relative flex items-start gap-3 rounded-xl border px-4 py-3 transition-colors cursor-pointer",
        task.is_completed
          ? "border-zinc-800/50 bg-zinc-900/20"
          : "border-zinc-800 bg-zinc-900 hover:border-zinc-700",
      ].join(" ")}
    >
      {/* Priority bar */}
      <div
        className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full"
        style={{ backgroundColor: priorityColor }}
      />

      {/* Toggle */}
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(task); }}
        className="mt-0.5 flex-shrink-0 transition-colors active:scale-[0.98]"
        style={{ color: task.is_completed ? "#10b981" : "#475569" }}
      >
        <CheckCircle2 className="h-[18px] w-[18px]" />
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-medium leading-snug ${
            task.is_completed ? "text-zinc-600 line-through" : "text-zinc-100"
          }`}
        >
          {task.title}
        </p>
        {task.description && (
          <p className="mt-0.5 text-xs text-zinc-500 line-clamp-1">{task.description}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {task.execution_date && (
            <span
              className={`inline-flex items-center gap-1 text-xs ${
                isOverdue ? "text-red-400" : "text-zinc-500"
              }`}
            >
              <Clock className="h-3 w-3" />
              {task.has_time
                ? (() => {
                    const [datePart, timePart] = task.execution_date!.includes("T")
                      ? task.execution_date!.split("T")
                      : [task.execution_date!, ""];
                    const d = new Date(datePart + "T12:00:00");
                    return `${d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" })} ${timePart.slice(0, 5)}`;
                  })()
                : (() => {
                    const raw = task.execution_date!.slice(0, 10);
                    const d = new Date(raw + "T12:00:00");
                    return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
                  })()}
              {isOverdue && " · atrasada"}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 text-xs"
            style={{ color: priorityColor }}
          >
            <Flag className="h-3 w-3" />
            {priorityLabel[task.priority_level] ?? `P${task.priority_level}`}
          </span>
          {task.is_recurring && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-1.5 py-0.5 text-xs text-emerald-400">
              <Repeat2 className="h-2.5 w-2.5" />
              {task.recurrence_type === "daily" ? "Diária"
                : task.recurrence_type === "weekly" ? "Semanal"
                : task.recurrence_type === "monthly" ? "Mensal"
                : "Recorrente"}
            </span>
          )}
          {task.tags.map((tag) => (
            <TagBadge key={tag.id} name={tag.name} color={tag.color} />
          ))}
        </div>
      </div>
    </div>
  );
}
