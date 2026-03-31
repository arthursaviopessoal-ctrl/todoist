"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Target,
  Repeat2,
  Flag,
  Sparkles,
  Send,
  ArrowRight,
} from "lucide-react";
import type { TaskWithTags, GoalWithTasks, HabitWithLogs } from "@/types/database";

interface HomeViewProps {
  todayTasks: TaskWithTags[];
  goals: GoalWithTasks[];
  habits: HabitWithLogs[];
  userName: string | null;
}

function todayBrazil(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function greeting(): string {
  const hour = new Date().toLocaleString("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hour12: false,
  });
  const h = parseInt(hour);
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

function todayFormatted(): string {
  return new Date().toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function goalProgress(goal: GoalWithTasks): number {
  if (!goal.tasks.length) return 0;
  const done = goal.tasks.filter((t) => t.is_completed).length;
  return Math.round((done / goal.tasks.length) * 100);
}

const priorityLabel: Record<number, string> = { 1: "P1", 2: "P2", 3: "P3", 4: "P4" };
const priorityColor: Record<number, string> = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#6b7280",
};

export function HomeView({ todayTasks, goals, habits, userName }: HomeViewProps) {
  const today = todayBrazil();

  const pending = useMemo(() => todayTasks.filter((t) => !t.is_completed), [todayTasks]);
  const completed = useMemo(() => todayTasks.filter((t) => t.is_completed), [todayTasks]);

  const top3 = useMemo(
    () => [...pending].sort((a, b) => a.priority_level - b.priority_level).slice(0, 3),
    [pending]
  );

  const timed = useMemo(
    () =>
      pending
        .filter((t) => t.has_time && t.execution_date)
        .sort((a, b) => (a.execution_date! > b.execution_date! ? 1 : -1)),
    [pending]
  );

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === "active").slice(0, 3),
    [goals]
  );

  const todayHabits = useMemo(
    () =>
      habits.map((h) => ({
        ...h,
        doneToday: h.logs.some((l) => l.logged_date === today),
      })),
    [habits, today]
  );

  const firstName = userName?.split(" ")[0] ?? "você";

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-zinc-800 flex-shrink-0">
        <p className="text-xs text-zinc-500 capitalize mb-0.5">{todayFormatted()}</p>
        <h1 className="text-2xl font-bold text-zinc-100">
          {greeting()}, {firstName} 👋
        </h1>
      </div>

      {/* Two-column layout */}
      <div className="flex flex-1 gap-0 overflow-hidden min-h-0">

        {/* LEFT — Summaries */}
        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6 min-w-0">

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Total hoje", value: todayTasks.length, color: "text-zinc-100" },
              { label: "Concluídas", value: completed.length, color: "text-emerald-400" },
              { label: "Pendentes", value: pending.length, color: "text-amber-400" },
            ].map(({ label, value, color }) => (
              <div
                key={label}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 flex flex-col gap-1"
              >
                <span className={`text-2xl font-bold ${color}`}>{value}</span>
                <span className="text-xs text-zinc-500">{label}</span>
              </div>
            ))}
          </div>

          {/* Top 3 prioridades */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <Flag className="h-3.5 w-3.5" />
                Top prioridades
              </h2>
              <Link
                href="/dashboard"
                className="text-xs text-zinc-600 hover:text-zinc-400 flex items-center gap-0.5 transition-colors"
              >
                Ver todas <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {top3.length === 0 ? (
              <p className="text-sm text-zinc-600 italic">Nenhuma tarefa pendente hoje 🎉</p>
            ) : (
              <div className="flex flex-col gap-2">
                {top3.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3"
                  >
                    <span
                      className="flex-shrink-0 text-xs font-bold"
                      style={{ color: priorityColor[task.priority_level] ?? "#6b7280" }}
                    >
                      {priorityLabel[task.priority_level] ?? "P4"}
                    </span>
                    <span className="flex-1 text-sm text-zinc-200 truncate">{task.title}</span>
                    {task.has_time && task.execution_date && (
                      <span className="flex-shrink-0 flex items-center gap-1 text-xs text-zinc-500">
                        <Clock className="h-3 w-3" />
                        {task.execution_date.split("T")[1]?.slice(0, 5)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compromissos com hora */}
          {timed.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5 mb-3">
                <Clock className="h-3.5 w-3.5" />
                Compromissos de hoje
              </h2>
              <div className="flex flex-col gap-2">
                {timed.map((task) => (
                  <div key={task.id} className="flex items-center gap-3">
                    <span className="text-xs font-mono text-emerald-400 flex-shrink-0 w-10">
                      {task.execution_date!.split("T")[1]?.slice(0, 5)}
                    </span>
                    <div className="h-px flex-shrink-0 w-3 bg-zinc-700" />
                    <span className="text-sm text-zinc-300 truncate">{task.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metas ativas */}
          {activeGoals.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5" />
                  Metas ativas
                </h2>
                <Link
                  href="/metas"
                  className="text-xs text-zinc-600 hover:text-zinc-400 flex items-center gap-0.5 transition-colors"
                >
                  Ver todas <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex flex-col gap-3">
                {activeGoals.map((goal) => {
                  const pct = goalProgress(goal);
                  return (
                    <Link key={goal.id} href={`/metas/${goal.id}`}>
                      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 hover:border-zinc-700 transition-colors">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-zinc-200 truncate pr-2">{goal.title}</span>
                          <span className="text-xs text-zinc-500 flex-shrink-0">{pct}%</span>
                        </div>
                        <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Hábitos de hoje */}
          {todayHabits.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <Repeat2 className="h-3.5 w-3.5" />
                  Hábitos de hoje
                </h2>
                <Link
                  href="/habitos"
                  className="text-xs text-zinc-600 hover:text-zinc-400 flex items-center gap-0.5 transition-colors"
                >
                  Ver todos <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex flex-col gap-2">
                {todayHabits.map((habit) => (
                  <div
                    key={habit.id}
                    className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-2.5"
                  >
                    <CheckCircle2
                      className={`h-4 w-4 flex-shrink-0 ${
                        habit.doneToday ? "text-emerald-400" : "text-zinc-700"
                      }`}
                    />
                    <span
                      className={`text-sm truncate ${
                        habit.doneToday ? "text-zinc-400 line-through" : "text-zinc-200"
                      }`}
                    >
                      {habit.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT — Chat placeholder */}
        <div className="hidden lg:flex w-96 flex-shrink-0 flex-col border-l border-zinc-800">
          {/* Chat header */}
          <div className="flex items-center gap-2 px-5 py-4 border-b border-zinc-800">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600/20">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-100">Assistente IA</p>
              <p className="text-[10px] text-zinc-500">Em breve</p>
            </div>
          </div>

          {/* Messages area */}
          <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-900 border border-zinc-800">
              <Sparkles className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-300">Chat com IA em breve</p>
              <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                Aqui você poderá conversar com uma IA que tem acesso às suas tarefas, metas e hábitos — e pode criar e ajustar tudo por você.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center mt-2">
              {[
                "Como está minha semana?",
                "Me ajuda a planejar amanhã",
                "Quais tarefas são urgentes?",
              ].map((s) => (
                <span
                  key={s}
                  className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-zinc-500"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* Input area */}
          <div className="px-4 pb-4 pt-2 border-t border-zinc-800">
            <div className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 opacity-50 cursor-not-allowed">
              <input
                disabled
                placeholder="Em breve..."
                className="flex-1 bg-transparent text-sm text-zinc-400 placeholder-zinc-600 outline-none cursor-not-allowed"
              />
              <button disabled className="text-zinc-600">
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
