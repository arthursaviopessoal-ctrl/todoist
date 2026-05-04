"use client";

import { useState, useTransition } from "react";
import { X, RepeatIcon, Timer } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { TagBadge } from "@/components/ui/TagBadge";
import { createTask } from "@/lib/actions/actions";
import type { Project, Tag } from "@/types/database";

interface AddTaskModalProps {
  projects: Project[];
  tags: Tag[];
  onClose: () => void;
  defaultDate?: string;
  defaultProjectId?: string;
}

export function AddTaskModal({ projects, tags, onClose, defaultDate, defaultProjectId }: AddTaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [execDate, setExecDate] = useState(defaultDate ?? "");
  const [execTime, setExecTime] = useState("");
  const [recurrence, setRecurrence] = useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [isLongTask, setIsLongTask] = useState(false);
  const [energyLevel, setEnergyLevel] = useState<"high" | "medium" | "low" | null>(null);
  const [projectId, setProjectId] = useState(defaultProjectId ?? "");
  const [priority, setPriority] = useState("4");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function toggleTag(id: string) {
    setSelectedTags((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError("");

    const hasTime = !!execDate && !!execTime;
    const execution_date = execDate
      ? hasTime
        ? `${execDate}T${execTime}`
        : execDate
      : undefined;

    startTransition(async () => {
      const result = await createTask({
        title: title.trim(),
        description: description.trim() || undefined,
        execution_date,
        has_time: hasTime,
        project_id: projectId || undefined,
        priority_level: Number(priority),
        tag_ids: selectedTags,
        is_recurring: recurrence !== "none",
        recurrence_type: recurrence !== "none" ? recurrence as "daily" | "weekly" | "monthly" : undefined,
        energy_level: energyLevel,
        is_long_task: isLongTask,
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
          <h2 className="text-base font-semibold text-zinc-100">Nova tarefa</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors active:scale-[0.98]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
          <Input
            id="title"
            label="Título"
            placeholder="O que precisa ser feito?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Descrição</label>
            <textarea
              rows={2}
              placeholder="Detalhes opcionais..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>

          {/* Date + Time (both optional) */}
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="exec_date"
              type="date"
              label="Data (opcional)"
              value={execDate}
              onChange={(e) => setExecDate(e.target.value)}
            />
            <Input
              id="exec_time"
              type="time"
              label="Horário (opcional)"
              value={execTime}
              onChange={(e) => setExecTime(e.target.value)}
              disabled={!execDate}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              id="priority"
              label="Prioridade"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="1">P1 — Urgente</option>
              <option value="2">P2 — Alta</option>
              <option value="3">P3 — Média</option>
              <option value="4">P4 — Baixa</option>
            </Select>

            {/* Recurrence */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-zinc-300 flex items-center gap-1.5">
                <RepeatIcon className="h-3.5 w-3.5" />
                Repetição
              </label>
              <div className="flex gap-1.5">
                {([
                  { value: "none", label: "Não repete" },
                  { value: "daily", label: "Diária" },
                  { value: "weekly", label: "Semanal" },
                  { value: "monthly", label: "Mensal" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRecurrence(opt.value)}
                    disabled={opt.value !== "none" && !execDate}
                    className={`flex-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${
                      recurrence === opt.value
                        ? "border-emerald-600 bg-emerald-600/20 text-emerald-400"
                        : "border-zinc-700 text-zinc-500 hover:border-zinc-600"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Energy level */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-300">Energia necessária</label>
            <div className="flex gap-2">
              {([
                { value: "high", emoji: "⚡", label: "Alta" },
                { value: "medium", emoji: "🔋", label: "Média" },
                { value: "low", emoji: "😴", label: "Baixa" },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setEnergyLevel(energyLevel === opt.value ? null : opt.value)}
                  className={[
                    "flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors active:scale-[0.98]",
                    energyLevel === opt.value
                      ? "border-emerald-600 bg-emerald-600/20 text-emerald-400"
                      : "border-zinc-700 text-zinc-500 hover:border-zinc-600",
                  ].join(" ")}
                >
                  <span>{opt.emoji}</span>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <Select
            id="project"
            label="Projeto"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">Sem projeto</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>

          {/* Tags */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-zinc-300">Tags</label>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const selected = selectedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={`transition-opacity active:scale-[0.98] ${
                      selected ? "opacity-100" : "opacity-40 hover:opacity-70"
                    }`}
                  >
                    <TagBadge name={tag.name} color={tag.color} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Longa duração */}
          <button
            type="button"
            onClick={() => setIsLongTask((v) => !v)}
            className={[
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors active:scale-[0.98] w-full",
              isLongTask
                ? "border-amber-600 bg-amber-600/20 text-amber-400"
                : "border-zinc-700 text-zinc-500 hover:border-zinc-600",
            ].join(" ")}
          >
            <Timer className="h-4 w-4 flex-shrink-0" />
            <span>Tarefa de longa duração</span>
            {isLongTask && <span className="ml-auto text-xs opacity-70">pode levar mais de um dia</span>}
          </button>

          {recurrence !== "none" && execDate && (
            <p className="text-xs text-emerald-500/80 flex items-center gap-1.5">
              <RepeatIcon className="h-3 w-3" />
              {recurrence === "daily" ? "Ao concluir, a data avança 1 dia automaticamente"
                : recurrence === "weekly" ? "Ao concluir, a data avança 1 semana automaticamente"
                : "Ao concluir, a data avança 1 mês automaticamente"}
            </p>
          )}

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={isPending}>
              Criar tarefa
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
