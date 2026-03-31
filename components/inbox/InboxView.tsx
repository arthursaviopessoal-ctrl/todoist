"use client";

import { useState, useOptimistic, useTransition } from "react";
import { Plus, Send, CheckCircle2, Flag, Folder } from "lucide-react";
import { TagBadge } from "@/components/ui/TagBadge";
import { TaskEditModal } from "@/components/tasks/TaskEditModal";
import { createTask, completeTask } from "@/lib/actions/actions";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface InboxViewProps {
  tasks: TaskWithTags[];
  projects: Project[];
  tags: Tag[];
}

const priorityColors: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#6b7280",
};

export function InboxView({ tasks, projects, tags }: InboxViewProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSubmitting, startSubmit] = useTransition();
  const [editingTask, setEditingTask] = useState<TaskWithTags | null>(null);
  const [, startComplete] = useTransition();

  const [optimisticTasks, applyOptimistic] = useOptimistic(
    tasks,
    (state: TaskWithTags[], action: { type: "remove"; id: string } | { type: "add"; task: TaskWithTags }) => {
      if (action.type === "remove") return state.filter((t) => t.id !== action.id);
      return [action.task, ...state];
    }
  );

  function handleComplete(task: TaskWithTags) {
    startComplete(async () => {
      applyOptimistic({ type: "remove", id: task.id });
      await completeTask(task.id);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const t = title.trim();
    const d = description.trim();
    setTitle("");
    setDescription("");
    setIsExpanded(false);
    startSubmit(async () => {
      await createTask({ title: t, description: d || undefined });
    });
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-slate-800 px-6 py-4">
        <h2 className="text-lg font-semibold text-slate-100">Caixa de entrada</h2>
        <p className="text-sm text-slate-500">
          {optimisticTasks.length} ideia{optimisticTasks.length !== 1 ? "s" : ""} aguardando
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-4">
        {/* Quick capture form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-700 bg-slate-900 overflow-hidden transition-all"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <Plus className="h-4 w-4 text-slate-500 flex-shrink-0" />
            <input
              type="text"
              placeholder="Capturar ideia rapidamente..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onFocus={() => setIsExpanded(true)}
              className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
            />
            {title.trim() && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-shrink-0 rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-500 transition-colors active:scale-[0.98]"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {isExpanded && (
            <div className="border-t border-slate-800 px-4 pb-3">
              <textarea
                rows={2}
                placeholder="Descrição (opcional)..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-2 w-full bg-transparent text-sm text-slate-400 placeholder-slate-600 outline-none resize-none"
              />
              <div className="flex justify-end gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => { setIsExpanded(false); setDescription(""); }}
                  className="rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:text-slate-300 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]"
                >
                  {isSubmitting && (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  Adicionar
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Task list */}
        {optimisticTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <p className="text-2xl mb-2">📥</p>
            <p className="text-slate-400 font-medium">Caixa vazia</p>
            <p className="text-sm text-slate-600 mt-1">Capture suas ideias acima.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {optimisticTasks.map((task) => (
              <InboxCard
                key={task.id}
                task={task}
                onComplete={handleComplete}
                onEdit={setEditingTask}
              />
            ))}
          </div>
        )}
      </div>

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

function InboxCard({
  task,
  onComplete,
  onEdit,
}: {
  task: TaskWithTags;
  onComplete: (t: TaskWithTags) => void;
  onEdit: (t: TaskWithTags) => void;
}) {
  const priorityColor = priorityColors[task.priority_level] ?? "#6b7280";

  return (
    <div
      onClick={() => onEdit(task)}
      className="relative flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 hover:border-slate-700 transition-colors cursor-pointer"
    >
      <div
        className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full"
        style={{ backgroundColor: priorityColor }}
      />

      <button
        onClick={(e) => { e.stopPropagation(); onComplete(task); }}
        className="mt-0.5 flex-shrink-0 text-slate-600 hover:text-emerald-400 transition-colors active:scale-[0.98]"
      >
        <CheckCircle2 className="h-[18px] w-[18px]" />
      </button>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-100 leading-snug">{task.title}</p>
        {task.description && (
          <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{task.description}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {task.project && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: task.project.color }} />
              {task.project.name}
            </span>
          )}
          {task.tags.map((tag) => (
            <TagBadge key={tag.id} name={tag.name} color={tag.color} />
          ))}
        </div>
      </div>

      <span
        className="flex-shrink-0 text-xs font-medium flex items-center gap-1"
        style={{ color: priorityColor }}
      >
        <Flag className="h-3 w-3" />
        P{task.priority_level}
      </span>
    </div>
  );
}
