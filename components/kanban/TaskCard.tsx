"use client";

import { Draggable } from "@hello-pangea/dnd";
import { CheckCircle2, Clock, Flag, AlertCircle, Timer } from "lucide-react";
import { TagBadge } from "@/components/ui/TagBadge";
import type { TaskWithTags } from "@/types/database";

function todayBrazil() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

interface TaskCardProps {
  task: TaskWithTags;
  index: number;
  onComplete: (id: string) => void;
  onEdit: (task: TaskWithTags) => void;
}

const priorityColors = {
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#6b7280",
};

export function TaskCard({ task, index, onComplete, onEdit }: TaskCardProps) {
  const priorityColor = priorityColors[task.priority_level as keyof typeof priorityColors] ?? "#6b7280";
  const isOverdue = !task.is_completed && !task.is_in_progress && task.execution_date &&
    task.execution_date.slice(0, 10) < todayBrazil();

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={[
            "group relative rounded-xl border p-3.5 shadow-sm",
            "transition-all duration-150 cursor-grab active:cursor-grabbing",
            isOverdue
              ? "border-red-800/50 bg-red-950/20"
              : "border-zinc-800 bg-zinc-900",
            snapshot.isDragging ? "shadow-xl shadow-black/50 ring-1 ring-emerald-500/30 scale-[1.02]" : isOverdue ? "hover:border-red-700/50" : "hover:border-zinc-700",
          ].join(" ")}
        >
          {/* Priority indicator */}
          <div
            className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full"
            style={{ backgroundColor: priorityColor }}
          />

          <div className="flex items-start gap-2.5 pl-2">
            {/* Complete button */}
            <button
              onClick={(e) => { e.stopPropagation(); onComplete(task.id); }}
              className="mt-0.5 flex-shrink-0 text-zinc-600 hover:text-emerald-400 transition-colors active:scale-[0.98]"
              aria-label="Marcar como concluída"
            >
              <CheckCircle2 className="h-[18px] w-[18px]" />
            </button>

            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onEdit(task)}>
              {task.is_in_progress && (
                <div className="flex items-center gap-1 mb-1.5">
                  <Timer className="h-3 w-3 text-amber-400 flex-shrink-0" />
                  <span className="text-xs font-medium text-amber-400">
                    Em execução{task.started_at ? ` · iniciada ${new Date(task.started_at + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}` : ""}
                  </span>
                </div>
              )}
              {isOverdue && (
                <div className="flex items-center gap-1 mb-1.5">
                  <AlertCircle className="h-3 w-3 text-red-400 flex-shrink-0" />
                  <span className="text-xs font-medium text-red-400">
                    Atrasada · {new Date(task.execution_date!.slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}
                  </span>
                </div>
              )}
              <p className="text-sm font-medium text-zinc-100 leading-snug">{task.title}</p>

              {task.description && (
                <p className="mt-1 text-xs text-zinc-500 line-clamp-2">{task.description}</p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {task.energy_level && (
                  <span className="text-sm leading-none" title={
                    task.energy_level === "high" ? "Alta energia"
                    : task.energy_level === "medium" ? "Energia média"
                    : "Baixa energia"
                  }>
                    {task.energy_level === "high" ? "⚡" : task.energy_level === "medium" ? "🔋" : "😴"}
                  </span>
                )}

                {task.has_time && task.execution_date && (
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                    <Clock className="h-3 w-3" />
                    {task.execution_date.includes("T")
                      ? task.execution_date.split("T")[1].slice(0, 5)
                      : ""}
                  </span>
                )}

                {task.project && (
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: task.project.color }}
                    />
                    <span className="truncate max-w-[80px]">{task.project.name}</span>
                  </span>
                )}

                <span className="inline-flex items-center gap-1 text-xs" style={{ color: priorityColor }}>
                  <Flag className="h-3 w-3" />
                  P{task.priority_level}
                </span>

                {task.tags.map((tag) => (
                  <TagBadge key={tag.id} name={tag.name} color={tag.color} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
}
