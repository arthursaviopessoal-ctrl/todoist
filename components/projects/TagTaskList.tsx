"use client";

import { useOptimistic, useTransition, useState } from "react";
import { CheckCircle2, Clock, Flag, Plus } from "lucide-react";
import { TagBadge } from "@/components/ui/TagBadge";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import { TaskEditModal } from "@/components/tasks/TaskEditModal";
import { completeTask, uncompleteTask } from "@/lib/actions/actions";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface TagTaskListProps {
  tasks: TaskWithTags[];
  tag: Tag;
  projects: Project[];
  tags: Tag[];
}

const priorityColors: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#6b7280",
};

export function TagTaskList({ tasks, tag, projects, tags }: TagTaskListProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithTags | null>(null);
  const [, startTransition] = useTransition();

  const [optimisticTasks, applyOptimistic] = useOptimistic(
    tasks,
    (state: TaskWithTags[], { id, completed }: { id: string; completed: boolean }) =>
      state.map((t) => (t.id === id ? { ...t, is_completed: completed } : t))
  );

  function handleToggle(task: TaskWithTags) {
    startTransition(async () => {
      applyOptimistic({ id: task.id, completed: !task.is_completed });
      if (task.is_completed) {
        await uncompleteTask(task.id);
      } else {
        await completeTask(task.id);
      }
    });
  }

  const pending = optimisticTasks.filter((t) => !t.is_completed);
  const completed = optimisticTasks.filter((t) => t.is_completed);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: tag.color }}
          />
          <div>
            <h2 className="text-lg font-semibold text-slate-100">{tag.name}</h2>
            <p className="text-sm text-slate-500">
              {pending.length} a fazer · {completed.length} concluídas
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600/20 px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Nova tarefa
        </button>
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-6">
        {pending.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              A fazer ({pending.length})
            </h3>
            <div className="flex flex-col gap-1.5">
              {pending.map((task) => (
                <TaskRow key={task.id} task={task} onToggle={handleToggle} onEdit={setEditingTask} />
              ))}
            </div>
          </section>
        )}

        {completed.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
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
            <p className="text-slate-500">Nenhuma tarefa com esta tag.</p>
          </div>
        )}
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
    !task.is_completed && task.execution_date && new Date(task.execution_date) < now;
  const priorityColor = priorityColors[task.priority_level] ?? "#6b7280";

  return (
    <div
      onClick={() => onEdit(task)}
      className={[
        "relative flex items-start gap-3 rounded-xl border px-4 py-3 transition-colors cursor-pointer",
        task.is_completed
          ? "border-slate-800/50 bg-slate-900/20"
          : "border-slate-800 bg-slate-900 hover:border-slate-700",
      ].join(" ")}
    >
      <div
        className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full"
        style={{ backgroundColor: priorityColor }}
      />

      <button
        onClick={(e) => { e.stopPropagation(); onToggle(task); }}
        className="mt-0.5 flex-shrink-0 transition-colors active:scale-[0.98]"
        style={{ color: task.is_completed ? "#10b981" : "#475569" }}
      >
        <CheckCircle2 className="h-[18px] w-[18px]" />
      </button>

      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-medium leading-snug ${
            task.is_completed ? "text-slate-600 line-through" : "text-slate-100"
          }`}
        >
          {task.title}
        </p>
        {task.description && (
          <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{task.description}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {task.project && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: task.project.color }}
              />
              {task.project.name}
            </span>
          )}
          {task.execution_date && (
            <span className={`inline-flex items-center gap-1 text-xs ${isOverdue ? "text-red-400" : "text-slate-500"}`}>
              <Clock className="h-3 w-3" />
              {new Date(task.execution_date).toLocaleDateString("pt-BR", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
              {isOverdue && " · atrasada"}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs" style={{ color: priorityColor }}>
            <Flag className="h-3 w-3" />
            P{task.priority_level}
          </span>
          {task.tags
            .filter((t) => t.id !== task.tags[0]?.id)
            .map((t) => (
              <TagBadge key={t.id} name={t.name} color={t.color} />
            ))}
        </div>
      </div>
    </div>
  );
}
