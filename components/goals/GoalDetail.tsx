"use client";

import { useState, useTransition, useOptimistic } from "react";
import { useRouter } from "next/navigation";
import {
  Star, Calendar, CheckCircle2, Clock, Flag, Trash2,
  Plus, X, Link2, AlertCircle, CheckCheck, Zap, ListTodo, ArrowLeft,
} from "lucide-react";
import { TagBadge } from "@/components/ui/TagBadge";
import { TaskEditModal } from "@/components/tasks/TaskEditModal";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import {
  updateGoal, deleteGoal, linkTaskToGoal, unlinkTaskFromGoal,
  completeTask, uncompleteTask, createTask,
} from "@/lib/actions/actions";
import type { GoalWithTasks, TaskWithTags, Project, Tag } from "@/types/database";

interface GoalDetailProps {
  goal: GoalWithTasks;
  allTasks: TaskWithTags[];
  projects: Project[];
  tags: Tag[];
}

const STATUS_OPTIONS = [
  { value: "active", label: "Em andamento", color: "text-emerald-400" },
  { value: "completed", label: "Concluída", color: "text-blue-400" },
  { value: "abandoned", label: "Abandonada", color: "text-zinc-500" },
] as const;

const priorityColors: Record<number, string> = {
  1: "#ef4444", 2: "#f59e0b", 3: "#3b82f6", 4: "#6b7280",
};

function goalProgress(tasks: TaskWithTags[]) {
  if (tasks.length === 0) return 0;
  return Math.round((tasks.filter((t) => t.is_completed).length / tasks.length) * 100);
}

function daysUntilDeadline(deadline: string | null): number | null {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline + "T12:00:00").getTime() - Date.now()) / 86400000);
}

export function GoalDetail({ goal, allTasks, projects, tags }: GoalDetailProps) {
  const router = useRouter();
  const [editingTask, setEditingTask] = useState<TaskWithTags | null>(null);
  const [showAddTask, setShowAddTask] = useState(false);
  const [showLinkTask, setShowLinkTask] = useState(false);
  const [showEditGoal, setShowEditGoal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [, startTransition] = useTransition();

  const [optimisticTasks, applyOptimistic] = useOptimistic(
    goal.tasks,
    (state: TaskWithTags[], action: { type: "toggle"; id: string } | { type: "unlink"; id: string }) => {
      if (action.type === "unlink") return state.filter((t) => t.id !== action.id);
      return state.map((t) =>
        t.id === action.id ? { ...t, is_completed: !t.is_completed } : t
      );
    }
  );

  function handleToggle(task: TaskWithTags) {
    startTransition(async () => {
      applyOptimistic({ type: "toggle", id: task.id });
      if (task.is_completed) await uncompleteTask(task.id);
      else await completeTask(task.id);
    });
  }

  function handleUnlink(taskId: string) {
    startTransition(async () => {
      applyOptimistic({ type: "unlink", id: taskId });
      await unlinkTaskFromGoal(goal.id, taskId);
    });
  }

  function handleDeleteGoal() {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    startTransition(async () => {
      await deleteGoal(goal.id);
      router.push("/metas");
    });
  }

  const progress = goalProgress(optimisticTasks);
  const days = daysUntilDeadline(goal.deadline);
  const pending = optimisticTasks.filter((t) => !t.is_completed);
  const done = optimisticTasks.filter((t) => t.is_completed);
  const overdue = pending.filter(
    (t) => t.execution_date && new Date(t.execution_date) < new Date()
  );

  // Tasks not yet linked to this goal
  const linkedIds = new Set(optimisticTasks.map((t) => t.id));
  const unlinkableTasks = allTasks.filter((t) => !linkedIds.has(t.id));

  let barColor = "bg-emerald-500";
  if (days !== null && days < 0) barColor = "bg-red-500";
  else if (days !== null && days <= 14 && progress < 50) barColor = "bg-amber-500";

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center gap-3 mb-1">
          <button
            onClick={() => router.push("/metas")}
            className="text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {goal.is_priority && <Star className="h-4 w-4 text-amber-400 fill-amber-400 flex-shrink-0" />}
            <h2 className="text-lg font-semibold text-zinc-100 truncate">{goal.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowEditGoal(true)}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 transition-colors"
            >
              Editar
            </button>
            <button
              onClick={handleDeleteGoal}
              className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${
                confirmDelete
                  ? "border border-red-600/40 bg-red-600/20 text-red-400"
                  : "text-zinc-600 hover:text-red-400"
              }`}
            >
              {confirmDelete ? "Confirmar exclusão" : "Excluir"}
            </button>
          </div>
        </div>
        {goal.description && (
          <p className="text-sm text-zinc-500 ml-7">{goal.description}</p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-6">
        {/* Progress card */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-zinc-300">Progresso geral</span>
            <span className="text-2xl font-bold text-zinc-100">{progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-zinc-800">
            <div
              className={`h-2 rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          {goal.deadline && (
            <div className={`flex items-center gap-1.5 text-xs ${
              days === null ? "text-zinc-500"
              : days < 0 ? "text-red-400"
              : days <= 7 && progress < 80 ? "text-red-400"
              : days <= 14 && progress < 50 ? "text-amber-400"
              : "text-zinc-500"
            }`}>
              <Calendar className="h-3 w-3" />
              {days === null ? "" : days < 0
                ? `Prazo venceu há ${Math.abs(days)} dia${Math.abs(days) !== 1 ? "s" : ""}`
                : days === 0 ? "Prazo: hoje"
                : `${days} dia${days !== 1 ? "s" : ""} restante${days !== 1 ? "s" : ""}`}
            </div>
          )}
        </div>

        {/* Mini stats */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Total", value: optimisticTasks.length, icon: ListTodo, color: "text-zinc-300" },
            { label: "Concluídas", value: done.length, icon: CheckCheck, color: "text-emerald-400" },
            { label: "Pendentes", value: pending.length, icon: Clock, color: "text-blue-400" },
            { label: "Em atraso", value: overdue.length, icon: AlertCircle, color: "text-red-400" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
              <div className="flex items-center gap-1.5">
                <Icon className={`h-3.5 w-3.5 ${color}`} />
                <span className="text-xs text-zinc-500">{label}</span>
              </div>
              <span className={`text-2xl font-bold ${color}`}>{value}</span>
            </div>
          ))}
        </div>

        {/* Status selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Status:</span>
          <div className="flex gap-2">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => {
                  startTransition(async () => {
                    await updateGoal(goal.id, {
                      title: goal.title,
                      description: goal.description ?? undefined,
                      deadline: goal.deadline ?? undefined,
                      status: opt.value,
                      is_priority: goal.is_priority,
                    });
                  });
                }}
                className={[
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  goal.status === opt.value
                    ? `${opt.color} border-current bg-current/10`
                    : "border-zinc-700 text-zinc-500 hover:border-zinc-600",
                ].join(" ")}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tasks section — Kanban por prioridade */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Tarefas ({optimisticTasks.length})
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setShowLinkTask(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 transition-colors"
              >
                <Link2 className="h-3.5 w-3.5" />
                Vincular existente
              </button>
              <button
                onClick={() => setShowAddTask(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-600/20 px-2.5 py-1.5 text-xs text-emerald-400 hover:bg-emerald-600/30 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Nova tarefa
              </button>
            </div>
          </div>

          {optimisticTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 rounded-xl border border-zinc-800 border-dashed text-center">
              <p className="text-sm text-zinc-600">Nenhuma tarefa vinculada ainda.</p>
            </div>
          ) : (
            <GoalKanban
              tasks={optimisticTasks}
              onToggle={handleToggle}
              onEdit={setEditingTask}
              onUnlink={handleUnlink}
            />
          )}
        </section>
      </div>

      {/* Link existing task modal */}
      {showLinkTask && (
        <LinkTaskModal
          tasks={unlinkableTasks}
          goalId={goal.id}
          onClose={() => setShowLinkTask(false)}
        />
      )}

      {/* Add new task and auto-link */}
      {showAddTask && (
        <AddAndLinkModal
          goalId={goal.id}
          projects={projects}
          tags={tags}
          onClose={() => setShowAddTask(false)}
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

      {showEditGoal && (
        <EditGoalModal
          goal={goal}
          onClose={() => setShowEditGoal(false)}
        />
      )}
    </div>
  );
}

const PRIORITY_COLUMNS = [
  { level: 1, label: "P1 · Urgente", color: "#ef4444", bg: "bg-red-500/10", border: "border-red-500/20" },
  { level: 2, label: "P2 · Alta", color: "#f59e0b", bg: "bg-amber-500/10", border: "border-amber-500/20" },
  { level: 3, label: "P3 · Normal", color: "#3b82f6", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  { level: 4, label: "P4 · Baixa", color: "#6b7280", bg: "bg-zinc-500/10", border: "border-zinc-500/20" },
];

function GoalKanban({
  tasks, onToggle, onEdit, onUnlink,
}: {
  tasks: TaskWithTags[];
  onToggle: (t: TaskWithTags) => void;
  onEdit: (t: TaskWithTags) => void;
  onUnlink: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {PRIORITY_COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.priority_level === col.level);
        const colPending = colTasks.filter((t) => !t.is_completed);
        const colDone = colTasks.filter((t) => t.is_completed);

        return (
          <div key={col.level} className="flex flex-col gap-2 min-w-0">
            {/* Column header */}
            <div className={`flex items-center justify-between rounded-lg border px-3 py-2 ${col.bg} ${col.border}`}>
              <span className="text-xs font-semibold" style={{ color: col.color }}>
                {col.label}
              </span>
              <span className="text-xs text-zinc-500 font-medium">{colTasks.length}</span>
            </div>

            {/* Cards */}
            <div className="flex flex-col gap-1.5">
              {colPending.map((task) => (
                <GoalTaskRow
                  key={task.id}
                  task={task}
                  onToggle={onToggle}
                  onEdit={onEdit}
                  onUnlink={onUnlink}
                />
              ))}
              {colDone.map((task) => (
                <div key={task.id} className="opacity-40">
                  <GoalTaskRow
                    task={task}
                    onToggle={onToggle}
                    onEdit={onEdit}
                    onUnlink={onUnlink}
                  />
                </div>
              ))}
              {colTasks.length === 0 && (
                <div className="rounded-lg border border-dashed border-zinc-800 px-3 py-4 text-center">
                  <p className="text-xs text-zinc-700">Nenhuma</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function GoalTaskRow({
  task, onToggle, onEdit, onUnlink,
}: {
  task: TaskWithTags;
  onToggle: (t: TaskWithTags) => void;
  onEdit: (t: TaskWithTags) => void;
  onUnlink: (id: string) => void;
}) {
  const pc = priorityColors[task.priority_level] ?? "#6b7280";
  return (
    <div
      onClick={() => onEdit(task)}
      className="group relative flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 hover:border-zinc-700 transition-colors cursor-pointer"
    >
      <div className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full" style={{ backgroundColor: pc }} />
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(task); }}
        className="mt-0.5 flex-shrink-0 transition-colors"
        style={{ color: task.is_completed ? "#10b981" : "#475569" }}
      >
        <CheckCircle2 className="h-[18px] w-[18px]" />
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium leading-snug ${task.is_completed ? "line-through text-zinc-600" : "text-zinc-100"}`}>
          {task.title}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {task.has_time && task.execution_date?.includes("T") && (
            <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
              <Clock className="h-3 w-3" />
              {task.execution_date.split("T")[1].slice(0, 5)}
            </span>
          )}
          {task.project && (
            <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: task.project.color }} />
              {task.project.name}
            </span>
          )}
          {task.tags.map((tag) => (
            <TagBadge key={tag.id} name={tag.name} color={tag.color} />
          ))}
        </div>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onUnlink(task.id); }}
        className="opacity-0 group-hover:opacity-100 flex-shrink-0 p-1 rounded text-zinc-600 hover:text-red-400 transition-all"
        title="Desvincular"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function LinkTaskModal({
  tasks, goalId, onClose,
}: {
  tasks: TaskWithTags[];
  goalId: string;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [, startTransition] = useTransition();

  const filtered = tasks.filter((t) =>
    t.title.toLowerCase().includes(search.toLowerCase())
  );

  function handleLink(taskId: string) {
    startTransition(async () => {
      await linkTaskToGoal(goalId, taskId);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl flex flex-col max-h-[70vh]">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">Vincular tarefa existente</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-4 py-3 border-b border-zinc-800">
          <input
            type="text"
            placeholder="Buscar tarefa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 outline-none"
          />
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-600">
              {tasks.length === 0 ? "Todas as tarefas já estão vinculadas." : "Nenhuma tarefa encontrada."}
            </p>
          ) : (
            filtered.map((task) => (
              <button
                key={task.id}
                onClick={() => handleLink(task.id)}
                className="w-full flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-zinc-800 transition-colors text-left"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-zinc-200 truncate">{task.title}</p>
                  {task.project && (
                    <p className="text-xs text-zinc-500 mt-0.5">{task.project.name}</p>
                  )}
                </div>
                <Plus className="h-4 w-4 text-zinc-500 flex-shrink-0 mt-0.5" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function AddAndLinkModal({
  goalId, projects, tags, onClose,
}: {
  goalId: string;
  projects: Project[];
  tags: Tag[];
  onClose: () => void;
}) {
  // We use AddTaskModal but after creation we link to the goal
  // Simplest approach: inline form
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [priority, setPriority] = useState("4");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    startTransition(async () => {
      const result = await createTask({
        title: title.trim(),
        project_id: projectId || undefined,
        priority_level: Number(priority),
      });
      if (result?.data) {
        await linkTaskToGoal(goalId, result.data.id);
      }
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">Nova tarefa para esta meta</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Título</label>
            <input
              type="text"
              placeholder="O que precisa ser feito?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-zinc-300">Projeto</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="">Sem projeto</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-zinc-300">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="1">P1 — Urgente</option>
                <option value="2">P2 — Alta</option>
                <option value="3">P3 — Média</option>
                <option value="4">P4 — Baixa</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:bg-zinc-800 transition-colors">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || !title.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]"
            >
              {isPending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              Criar e vincular
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditGoalModal({ goal, onClose }: { goal: GoalWithTasks; onClose: () => void }) {
  const [title, setTitle] = useState(goal.title);
  const [description, setDescription] = useState(goal.description ?? "");
  const [deadline, setDeadline] = useState(goal.deadline ?? "");
  const [isPriority, setIsPriority] = useState(goal.is_priority);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError("");
    startTransition(async () => {
      const result = await updateGoal(goal.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        deadline: deadline || undefined,
        status: goal.status,
        is_priority: isPriority,
      });
      if (result?.error) setError(result.error);
      else onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">Editar meta</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Título</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Descrição</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-zinc-300">Prazo</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-zinc-300">Prioridade</label>
              <button
                type="button"
                onClick={() => setIsPriority((v) => !v)}
                className={[
                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  isPriority
                    ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                    : "border-zinc-700 text-zinc-500 hover:border-zinc-600",
                ].join(" ")}
              >
                <Star className={`h-4 w-4 ${isPriority ? "fill-amber-400" : ""}`} />
                {isPriority ? "Foco principal" : "Marcar como foco"}
              </button>
            </div>
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:bg-zinc-800 transition-colors">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || !title.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]"
            >
              {isPending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
