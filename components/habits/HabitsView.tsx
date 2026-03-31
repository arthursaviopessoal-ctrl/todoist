"use client";

import { useState, useTransition } from "react";
import { Plus, Pencil, Trash2, X, Flame, Calendar } from "lucide-react";
import type { HabitWithLogs } from "@/types/database";
import { createHabit, updateHabit, deleteHabit, logHabit, unlogHabit } from "@/lib/actions/actions";
import { useRouter } from "next/navigation";

interface HabitsViewProps {
  habits: HabitWithLogs[];
}

function todayBrazil(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/** Returns Mon–Sun of the current week in Brazil timezone */
function getCurrentWeekDays(): string[] {
  const todayStr = todayBrazil();
  const [y, m, d] = todayStr.split("-").map(Number);
  const base = new Date(y, m - 1, d);
  const dow = base.getDay(); // 0=Sun … 6=Sat
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(y, m - 1, d + mondayOffset + i);
    return day.toLocaleDateString("en-CA");
  });
}

function getDayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "");
}

function calcStreak(logs: { logged_date: string }[]): number {
  const logged = new Set(logs.map((l) => l.logged_date));
  const today = todayBrazil();
  let streak = 0;
  let [y, m, d] = today.split("-").map(Number);
  let cur = new Date(y, m - 1, d);

  // If today not logged, start from yesterday
  if (!logged.has(today)) cur.setDate(cur.getDate() - 1);

  while (true) {
    const str = cur.toLocaleDateString("en-CA");
    if (!logged.has(str)) break;
    streak++;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

function calcWeeklyAvg(logs: { logged_date: string }[]): number {
  if (!logs.length) return 0;
  const logged = new Set(logs.map((l) => l.logged_date));
  const today = todayBrazil();
  const [y, m, d] = today.split("-").map(Number);
  const counts: number[] = [];
  for (let w = 1; w <= 4; w++) {
    let count = 0;
    for (let i = 0; i < 7; i++) {
      const day = new Date(y, m - 1, d - w * 7 + i);
      if (logged.has(day.toLocaleDateString("en-CA"))) count++;
    }
    counts.push(count);
  }
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  return Math.round(avg * 10) / 10;
}

function calcMonthCount(logs: { logged_date: string }[]): number {
  const prefix = todayBrazil().slice(0, 7); // "YYYY-MM"
  return logs.filter((l) => l.logged_date.startsWith(prefix)).length;
}

function currentMonthLabel(): string {
  const today = todayBrazil();
  const [y, m] = today.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
}

// ─── Modal ────────────────────────────────────────────────────────────────────

interface HabitModalProps {
  initial?: { id: string; title: string; target_days_per_week: number };
  onClose: () => void;
}

function HabitModal({ initial, onClose }: HabitModalProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [target, setTarget] = useState(initial?.target_days_per_week ?? 3);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError("");
    startTransition(async () => {
      const result = initial
        ? await updateHabit(initial.id, { title: title.trim(), target_days_per_week: target })
        : await createHabit({ title: title.trim(), target_days_per_week: target });
      if (result?.error) {
        setError(result.error);
      } else {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">
            {initial ? "Editar hábito" : "Novo hábito"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Nome do hábito</label>
            <input
              type="text"
              placeholder="Ex: Meditação, Exercícios..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">
              Meta semanal:{" "}
              <span className="text-emerald-400">{target}x por semana</span>
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTarget(n)}
                  className={[
                    "h-8 w-8 rounded-lg text-sm font-medium transition-colors",
                    target === n
                      ? "bg-emerald-600 text-white"
                      : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700",
                  ].join(" ")}
                >
                  {n}
                </button>
              ))}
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
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
            >
              {isPending && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {initial ? "Salvar" : "Criar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

interface HabitRowProps {
  habit: HabitWithLogs;
  days: string[];
  monthLabel: string;
  onEdit: () => void;
  onDelete: () => void;
}

function HabitRow({ habit, days, monthLabel, onEdit, onDelete }: HabitRowProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const logged = new Set(habit.logs.map((l) => l.logged_date));
  const today = todayBrazil();
  const streak = calcStreak(habit.logs);
  const avg = calcWeeklyAvg(habit.logs);
  const monthCount = calcMonthCount(habit.logs);

  function isLogged(date: string): boolean {
    if (date in optimistic) return optimistic[date];
    return logged.has(date);
  }

  function toggleDay(date: string) {
    if (date > today) return;
    const current = isLogged(date);
    setOptimistic((prev) => ({ ...prev, [date]: !current }));
    startTransition(async () => {
      if (current) {
        await unlogHabit(habit.id, date);
      } else {
        await logHabit(habit.id, date);
      }
      setOptimistic((prev) => {
        const next = { ...prev };
        delete next[date];
        return next;
      });
      router.refresh();
    });
  }

  const thisWeekLogged = days.filter((d) => isLogged(d)).length;
  const progressPct = Math.min(100, (thisWeekLogged / habit.target_days_per_week) * 100);
  const metTarget = thisWeekLogged >= habit.target_days_per_week;

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition-colors hover:border-zinc-700">
      <div className="flex items-start gap-4">
        {/* Left: title + grid + progress */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-zinc-100 truncate">{habit.title}</span>
            {streak >= 3 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-400">
                <Flame className="h-3 w-3" />
                {streak}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-500 mb-3">
            <span>
              Semana:{" "}
              <span className={metTarget ? "text-emerald-400" : "text-zinc-400"}>
                {thisWeekLogged}
              </span>
              /{habit.target_days_per_week}x
            </span>
            <span>Média: {avg}x/sem</span>
          </div>

          {/* Week grid */}
          <div className="flex items-center gap-1.5">
            {days.map((date) => {
              const done = isLogged(date);
              const isToday = date === today;
              const isFuture = date > today;
              return (
                <button
                  key={date}
                  onClick={() => toggleDay(date)}
                  disabled={isFuture || pending}
                  title={date}
                  className={[
                    "flex flex-col items-center gap-1",
                    isFuture ? "cursor-not-allowed opacity-30" : "cursor-pointer",
                  ].join(" ")}
                >
                  <span className="text-[10px] text-zinc-600 capitalize">{getDayLabel(date)}</span>
                  <span
                    className={[
                      "h-7 w-7 rounded-lg flex items-center justify-center text-xs transition-all",
                      done
                        ? "bg-emerald-500 text-white shadow-sm shadow-emerald-900/50"
                        : isToday
                        ? "bg-zinc-800 ring-1 ring-emerald-500/50 text-zinc-500 hover:bg-zinc-700"
                        : "bg-zinc-800 text-zinc-600 hover:bg-zinc-700",
                    ].join(" ")}
                  >
                    {done ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Progress bar */}
          <div className="mt-3 h-1 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className={[
                "h-full rounded-full transition-all duration-500",
                metTarget ? "bg-emerald-500" : "bg-emerald-600/60",
              ].join(" ")}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Right: monthly stat + actions */}
        <div className="flex flex-col items-end gap-3 flex-shrink-0">
          <div className="flex items-center gap-1">
            <button
              onClick={onEdit}
              className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-800 hover:text-zinc-400 transition-colors"
              title="Editar"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onDelete}
              className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-800 hover:text-red-400 transition-colors"
              title="Excluir"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Monthly counter */}
          <div className="flex flex-col items-center rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 min-w-[64px]">
            <span className="text-xl font-bold text-zinc-100 leading-none">{monthCount}</span>
            <span className="text-[10px] text-zinc-500 mt-1 text-center leading-tight capitalize">
              {monthLabel}
            </span>
            <Calendar className="h-3 w-3 text-zinc-600 mt-1" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────────

export function HabitsView({ habits }: HabitsViewProps) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithLogs | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const days = getCurrentWeekDays();
  const monthLabel = currentMonthLabel();

  function handleDelete(id: string) {
    setDeletingId(null);
    startTransition(async () => {
      await deleteHabit(id);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Hábitos</h1>
          <p className="text-xs text-zinc-500 mt-0.5">Acompanhe sua consistência diária</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Novo hábito
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {habits.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="text-4xl mb-3">🌱</div>
            <p className="text-zinc-400 font-medium">Nenhum hábito ainda</p>
            <p className="text-zinc-600 text-sm mt-1">
              Crie seu primeiro hábito para começar a rastrear
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Criar hábito
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 max-w-2xl">
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                days={days}
                monthLabel={monthLabel}
                onEdit={() => setEditingHabit(habit)}
                onDelete={() => setDeletingId(habit.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreate && <HabitModal onClose={() => setShowCreate(false)} />}
      {editingHabit && (
        <HabitModal
          initial={editingHabit}
          onClose={() => setEditingHabit(null)}
        />
      )}

      {/* Delete confirmation */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl p-6">
            <h2 className="text-base font-semibold text-zinc-100 mb-2">Excluir hábito?</h2>
            <p className="text-sm text-zinc-500 mb-5">
              Todo o histórico de registros será perdido. Essa ação não pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeletingId(null)}
                className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:bg-zinc-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(deletingId)}
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50 transition-colors"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
