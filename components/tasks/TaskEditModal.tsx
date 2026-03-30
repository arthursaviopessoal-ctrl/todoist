"use client";

import { useState, useTransition } from "react";
import { X, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { TagBadge } from "@/components/ui/TagBadge";
import { updateTask, deleteTask } from "@/lib/actions/actions";
import type { TaskWithTags, Project, Tag } from "@/types/database";

interface TaskEditModalProps {
  task: TaskWithTags;
  projects: Project[];
  tags: Tag[];
  onClose: () => void;
}

function toLocalDatetimeValue(iso: string | null) {
  if (!iso) return "";
  // Convert UTC ISO to local datetime-local string
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TaskEditModal({ task, projects, tags, onClose }: TaskEditModalProps) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [executionDate, setExecutionDate] = useState(toLocalDatetimeValue(task.execution_date));
  const [projectId, setProjectId] = useState(task.project_id ?? "");
  const [priority, setPriority] = useState(String(task.priority_level));
  const [selectedTags, setSelectedTags] = useState<string[]>(task.tags.map((t) => t.id));
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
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
    startTransition(async () => {
      const result = await updateTask(task.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        execution_date: executionDate || undefined,
        project_id: projectId || undefined,
        priority_level: Number(priority),
        tag_ids: selectedTags,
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
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-100">Editar tarefa</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-300 transition-colors active:scale-[0.98]"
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
            <label className="text-sm font-medium text-slate-300">Descrição</label>
            <textarea
              rows={2}
              placeholder="Detalhes opcionais..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="edit-date"
              type="datetime-local"
              label="Data de execução"
              value={executionDate}
              onChange={(e) => setExecutionDate(e.target.value)}
            />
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
          </div>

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

          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-300">Tags</label>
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

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800 mt-1">
            {/* Delete */}
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors active:scale-[0.98] ${
                confirmDelete
                  ? "bg-red-600/20 text-red-400 border border-red-600/40"
                  : "text-slate-600 hover:text-red-400"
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
