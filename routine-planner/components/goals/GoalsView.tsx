"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Star, Target, Calendar, CheckCircle2, ChevronRight, Flame } from "lucide-react";
import { createGoal, updateGoal, deleteGoal } from "@/lib/actions/actions";
import type { GoalWithTasks } from "@/types/database";

interface GoalsViewProps {
  goals: GoalWithTasks[];
}

const STATUS_LABELS = {
  active: "Em andamento",
  completed: "Concluída",
  abandoned: "Abandonada",
};

const STATUS_COLORS = {
  active: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  completed: "text-blue-400 bg-blue-400/10 border-blue-400/20",
  abandoned: "text-zinc-500 bg-zinc-500/10 border-zinc-500/20",
};

function goalProgress(goal: GoalWithTasks) {
  if (goal.tasks.length === 0) return 0;
  const done = goal.tasks.filter((t) => t.is_completed).length;
  return Math.round((done / goal.tasks.length) * 100);
}

function daysUntilDeadline(deadline: string | null): number | null {
  if (!deadline) return null;
  const now = new Date();
  const d = new Date(deadline + "T12:00:00");
  return Math.ceil((d.getTime() - now.getTime()) / 86400000);
}

function deadlineColor(days: number | null, progress: number): string {
  if (days === null) return "text-zinc-500";
  if (days < 0) return "text-red-400";
  if (days <= 7 && progress < 80) return "text-red-400";
  if (days <= 14 && progress < 50) return "text-amber-400";
  return "text-zinc-500";
}

export function GoalsView({ goals }: GoalsViewProps) {
  const [showCreate, setShowCreate] = useState(false);

  const priority = goals.filter((g) => g.is_priority && g.status === "active");
  const active = goals.filter((g) => !g.is_priority && g.status === "active");
  const others = goals.filter((g) => g.status !== "active");

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Metas</h2>
          <p className="text-sm text-zinc-500">
            {goals.filter((g) => g.status === "active").length} ativa{goals.filter((g) => g.status === "active").length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600/20 px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Nova meta
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-6">
        {/* Priority goal */}
        {priority.length > 0 && (
          <section>
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              Foco principal
            </h3>
            <div className="flex flex-col gap-2">
              {priority.map((goal) => (
                <GoalCard key={goal.id} goal={goal} highlight />
              ))}
            </div>
          </section>
        )}

        {/* Active goals */}
        {active.length > 0 && (
          <section>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Em andamento
            </h3>
            <div className="flex flex-col gap-2">
              {active.map((goal) => (
                <GoalCard key={goal.id} goal={goal} />
              ))}
            </div>
          </section>
        )}

        {goals.filter((g) => g.status === "active").length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <Target className="h-10 w-10 text-zinc-700 mb-3" />
            <p className="text-zinc-400 font-medium">Sem metas ainda</p>
            <p className="text-sm text-zinc-600 mt-1">Crie sua primeira meta para começar.</p>
          </div>
        )}

        {/* Completed / abandoned */}
        {others.length > 0 && (
          <section>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-600">
              Histórico
            </h3>
            <div className="flex flex-col gap-2 opacity-60">
              {others.map((goal) => (
                <GoalCard key={goal.id} goal={goal} />
              ))}
            </div>
          </section>
        )}
      </div>

      {showCreate && (
        <CreateGoalModal onClose={() => setShowCreate(false)} />
      )}
    </div>
  );
}

function GoalCard({ goal, highlight }: { goal: GoalWithTasks; highlight?: boolean }) {
  const progress = goalProgress(goal);
  const days = daysUntilDeadline(goal.deadline);
  const dColor = deadlineColor(days, progress);
  const total = goal.tasks.length;
  const done = goal.tasks.filter((t) => t.is_completed).length;

  // Progress bar color: red if behind, amber if warning, emerald normal
  let barColor = "bg-emerald-500";
  if (days !== null && days < 0) barColor = "bg-red-500";
  else if (days !== null && days <= 14 && progress < 50) barColor = "bg-amber-500";

  return (
    <Link
      href={`/metas/${goal.id}`}
      className={[
        "group flex flex-col gap-3 rounded-xl border p-4 transition-colors",
        highlight
          ? "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10"
          : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {highlight && <Star className="h-3.5 w-3.5 text-amber-400 flex-shrink-0 fill-amber-400" />}
          <p className="text-sm font-semibold text-zinc-100 truncate">{goal.title}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[goal.status]}`}>
            {STATUS_LABELS[goal.status]}
          </span>
          <ChevronRight className="h-4 w-4 text-zinc-600 group-hover:text-zinc-400 transition-colors" />
        </div>
      </div>

      {goal.description && (
        <p className="text-xs text-zinc-500 line-clamp-1">{goal.description}</p>
      )}

      {/* Progress bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-500">{done}/{total} tarefas concluídas</span>
          <span className="text-xs font-medium text-zinc-300">{progress}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-zinc-800">
          <div
            className={`h-1.5 rounded-full transition-all ${barColor}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Deadline */}
      {goal.deadline && (
        <div className={`flex items-center gap-1.5 text-xs ${dColor}`}>
          <Calendar className="h-3 w-3" />
          {days === null ? "" : days < 0
            ? `Prazo venceu há ${Math.abs(days)} dia${Math.abs(days) !== 1 ? "s" : ""}`
            : days === 0
            ? "Prazo: hoje"
            : `${days} dia${days !== 1 ? "s" : ""} restante${days !== 1 ? "s" : ""}`}
        </div>
      )}
    </Link>
  );
}

function CreateGoalModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [isPriority, setIsPriority] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError("");
    startTransition(async () => {
      const result = await createGoal({
        title: title.trim(),
        description: description.trim() || undefined,
        deadline: deadline || undefined,
        is_priority: isPriority,
      });
      if (result?.error) {
        setError(result.error);
      } else {
        onClose();
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">Nova meta</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors">
            <span className="text-lg leading-none">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Título</label>
            <input
              type="text"
              placeholder="Ex: Lançar o produto X"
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
              placeholder="Contexto, motivação, resultado esperado..."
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
                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors active:scale-[0.98]",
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
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:bg-zinc-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || !title.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]"
            >
              {isPending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              Criar meta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
