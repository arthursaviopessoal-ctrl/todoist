"use client";

import { useState, useTransition } from "react";
import { X, Trash2, RepeatIcon, Timer, Play, Square } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { TagBadge } from "@/components/ui/TagBadge";
import { updateTask, deleteTask, startTask, stopTask } from "@/lib/actions/actions";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface TaskEditModalProps {
  task: TaskWithTags;
  projects: Project[];
  tags: Tag[];
  onClose: () => void;
}

/** Split a stored execution_date into separate date and time parts */
function splitExecutionDate(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  if (iso.includes("T")) {
    const [datePart, timePart] = iso.split("T");
    // timePart might be "HH:MM" or "HH:MM:SS"
    return { date: datePart, time: timePart.slice(0, 5) };
  }
  // date-only stored value
  return { date: iso.slice(0, 10), time: "" };
}

export function TaskEditModal({ task, projects, tags, onClose }: TaskEditModalProps) {
  const { date: initDate, time: initTime } = splitExecutionDate(task.execution_date);

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [execDate, setExecDate] = useState(initDate);
  const [execTime, setExecTime] = useState(initTime);
  const [projectId, setProjectId] = useState(task.project_id ?? "");
  const [priority, setPriority] = useState(String(task.priority_level));
  const [selectedTags, setSelectedTags] = useState<string[]>(task.tags.map((t) => t.id));
  const [energyLevel, setEnergyLevel] = useState<"high" | "medium" | "low" | null>(
    task.energy_level ?? null
  );
  const [isLongTask, setIsLongTask] = useState(task.is_long_task ?? false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const [isStarting, startStartTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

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
      const result = await updateTask(task.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        execution_date,
        has_time: hasTime,
        project_id: projectId || undefined,
        priority_level: Number(priority),
        tag_ids: selectedTags,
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

  function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    startDeleteTransition(async () => {
      await deleteTask(task.id);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-zinc-100">Editar tarefa</h2>
            {task.is_recurring && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/20 px-2 py-0.5 text-xs text-emerald-400">
                <RepeatIcon className="h-3 w-3" />
                Recorrente
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors active:scale-[0.98]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
          <Input
            id="edit-title"
            label="Título"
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
              id="edit-date"
              type="date"
              label="Data (opcional)"
              value={execDate}
              onChange={(e) => {
                setExecDate(e.target.value);
                if (!e.target.value) setExecTime("");
              }}
            />
            <Input
              id="edit-time"
              type="time"
              label="Horário (opcional)"
              value={execTime}
              onChange={(e) => setExecTime(e.target.value)}
              disabled={!execDate}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              id="edit-priority"
              label="Prioridade"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="1">P1 — Urgente</option>
              <option value="2">P2 — Alta</option>
              <option value="3">P3 — Média</option>
              <option value="4">P4 — Baixa</option>
            </Select>

            <Select
              id="edit-project"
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

          {/* Longa duração */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLongTask((v) => !v)}
              className={[
                "flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors active:scale-[0.98]",
                isLongTask
                  ? "border-amber-600 bg-amber-600/20 text-amber-400"
                  : "border-zinc-700 text-zinc-500 hover:border-zinc-600",
              ].join(" ")}
            >
              <Timer className="h-4 w-4 flex-shrink-0" />
              Longa duração
            </button>

            {isLongTask && (
              task.is_in_progress ? (
                <button
                  type="button"
                  disabled={isStarting}
                  onClick={() => startStartTransition(async () => { await stopTask(task.id); onClose(); })}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-300 hover:border-zinc-500 transition-colors active:scale-[0.98]"
                >
                  <Square className="h-4 w-4" />
                  Pausar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isStarting}
                  onClick={() => startStartTransition(async () => { await startTask(task.id); onClose(); })}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-600/20 px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors active:scale-[0.98]"
                >
                  <Play className="h-4 w-4" />
                  Iniciar tarefa
                </button>
              )
            )}
          </div>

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

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800 mt-1">
            {/* Delete */}
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors active:scale-[0.98] ${
                confirmDelete
                  ? "bg-red-600/20 text-red-400 border border-red-600/40"
                  : "text-zinc-600 hover:text-red-400"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirmDelete ? "Confirmar exclusão" : "Excluir"}
            </button>

            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" loading={isPending}>
                Salvar
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
