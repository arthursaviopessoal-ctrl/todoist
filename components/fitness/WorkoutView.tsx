"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, Pencil, ExternalLink, X, Check, Dumbbell } from "lucide-react";
import { useRouter } from "next/navigation";
import { addExerciseToDay, updateExercise, deleteExercise } from "@/lib/actions/fitness-actions";
import type { WorkoutDayWithExercises, Exercise, ExerciseType } from "@/types/fitness";

const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const TAB_TO_DOW = [1, 2, 3, 4, 5, 6, 0];

const TYPES: {
  key: ExerciseType;
  label: string;
  textColor: string;
  dotColor: string;
  badgeBg: string;
  borderClass: string;
}[] = [
  { key: "warmup",  label: "Aquecimento", textColor: "text-amber-400",  dotColor: "bg-amber-400",  badgeBg: "bg-amber-400/10",  borderClass: "border-amber-900/40" },
  { key: "workout", label: "Treino",      textColor: "text-emerald-400", dotColor: "bg-emerald-400", badgeBg: "bg-emerald-400/10", borderClass: "border-emerald-900/40" },
  { key: "cardio",  label: "Cardio",      textColor: "text-sky-400",    dotColor: "bg-sky-400",    badgeBg: "bg-sky-400/10",    borderClass: "border-sky-900/40" },
];

interface WorkoutViewProps {
  initialData: WorkoutDayWithExercises[];
}

type ExForm = { name: string; sets: string; reps: string; exercise_type: ExerciseType; reference_url: string };

function getCurrentDayTab(): number {
  const dow = new Date().getDay();
  const idx = TAB_TO_DOW.indexOf(dow);
  return idx === -1 ? 0 : idx;
}

export function WorkoutView({ initialData }: WorkoutViewProps) {
  const router = useRouter();
  const [selectedTab, setSelectedTab] = useState(getCurrentDayTab);
  const [addingToType, setAddingToType] = useState<ExerciseType | null>(null);
  const [editingEx, setEditingEx] = useState<Exercise | null>(null);
  const [form, setForm] = useState<ExForm>({ name: "", sets: "3", reps: "10", exercise_type: "workout", reference_url: "" });
  const [isPending, startTransition] = useTransition();

  const dow = TAB_TO_DOW[selectedTab];
  const dayData = initialData.find((d) => d.day_of_week === dow);
  const exercises = dayData?.exercises ?? [];
  const hasAny = exercises.length > 0;

  function openAdd(type: ExerciseType) {
    setEditingEx(null);
    setForm({ name: "", sets: "3", reps: "10", exercise_type: type, reference_url: "" });
    setAddingToType(type);
  }

  function openEdit(ex: Exercise) {
    setForm({ name: ex.name, sets: String(ex.sets), reps: ex.reps, exercise_type: ex.exercise_type, reference_url: ex.reference_url ?? "" });
    setEditingEx(ex);
    setAddingToType(ex.exercise_type);
  }

  function closeForm() {
    setAddingToType(null);
    setEditingEx(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = {
      name: form.name.trim(),
      sets: Number(form.sets),
      reps: form.reps.trim(),
      exercise_type: form.exercise_type,
      reference_url: form.reference_url.trim() || undefined,
    };
    startTransition(async () => {
      if (editingEx) {
        await updateExercise(editingEx.id, data);
      } else {
        await addExerciseToDay(dow, data);
      }
      closeForm();
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteExercise(id);
      router.refresh();
    });
  }

  return (
    <div className="flex h-full flex-col">
      {/* Day tabs */}
      <div className="flex gap-0.5 border-b border-slate-800 px-6 pt-3">
        {DAYS.map((day, i) => {
          const active = i === selectedTab;
          const hasDow = TAB_TO_DOW[i];
          const hasData = initialData.some((d) => d.day_of_week === hasDow && d.exercises.length > 0);
          return (
            <button
              key={day}
              onClick={() => { setSelectedTab(i); closeForm(); }}
              className={[
                "relative px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors active:scale-[0.98]",
                active
                  ? "text-emerald-400 bg-slate-800 border-b-2 border-emerald-500"
                  : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50",
              ].join(" ")}
            >
              {day}
              {hasData && !active && (
                <span className="absolute top-2 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {!hasAny && !addingToType ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900">
              <Dumbbell className="h-7 w-7 text-slate-600" />
            </div>
            <p className="text-slate-400 font-medium mb-1">Nenhum exercício para {DAYS[selectedTab]}</p>
            <p className="text-slate-600 text-sm mb-6">Monte seu treino por tipo de exercício</p>
            <div className="flex gap-2">
              {TYPES.map((t) => (
                <button
                  key={t.key}
                  onClick={() => openAdd(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors active:scale-[0.98] ${t.borderClass} ${t.textColor} hover:bg-slate-800`}
                >
                  <Plus className="h-3.5 w-3.5" /> {t.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-2xl flex flex-col gap-5">
            {TYPES.map((typeInfo) => {
              const typeExercises = exercises.filter((e) => e.exercise_type === typeInfo.key);
              const isAddingHere = addingToType === typeInfo.key && !editingEx;

              return (
                <div key={typeInfo.key}>
                  {/* Section header */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${typeInfo.dotColor}`} />
                      <span className={`text-xs font-semibold uppercase tracking-wider ${typeInfo.textColor}`}>
                        {typeInfo.label}
                      </span>
                      {typeExercises.length > 0 && (
                        <span className="text-xs text-slate-600">{typeExercises.length}</span>
                      )}
                    </div>
                    <button
                      onClick={() => isAddingHere ? closeForm() : openAdd(typeInfo.key)}
                      className="rounded-lg p-1 text-slate-700 hover:text-slate-400 transition-colors active:scale-[0.98]"
                    >
                      {isAddingHere ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {/* Exercise list */}
                  <div className="flex flex-col gap-0.5">
                    {typeExercises.length === 0 && !isAddingHere && (
                      <p className="text-xs text-slate-700 py-1 pl-4">Nenhum exercício</p>
                    )}

                    {typeExercises.map((ex, idx) => {
                      const isEditing = editingEx?.id === ex.id;
                      if (isEditing) {
                        return (
                          <div key={ex.id} className={`rounded-xl border ${typeInfo.borderClass} bg-slate-900 p-4`}>
                            <ExerciseForm
                              form={form}
                              setForm={setForm}
                              isPending={isPending}
                              onSubmit={handleSubmit}
                              onCancel={closeForm}
                              isEdit
                            />
                          </div>
                        );
                      }
                      return (
                        <div
                          key={ex.id}
                          className="group flex items-center gap-3 rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2.5 hover:border-slate-700 transition-colors"
                        >
                          {/* Index */}
                          <span className={`flex-shrink-0 text-xs font-bold w-5 text-center ${typeInfo.textColor} opacity-60`}>
                            {idx + 1}
                          </span>

                          {/* Name */}
                          <span className="flex-1 min-w-0 text-sm text-slate-200 truncate">{ex.name}</span>

                          {/* Sets × Reps */}
                          <span className={`flex-shrink-0 text-xs font-medium rounded-md px-2 py-0.5 ${typeInfo.badgeBg} ${typeInfo.textColor}`}>
                            {ex.sets} × {ex.reps}
                          </span>

                          {/* Reference link */}
                          {ex.reference_url && (
                            <a
                              href={ex.reference_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex-shrink-0 text-slate-600 hover:text-blue-400 transition-colors"
                              title="Ver exemplo"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}

                          {/* Actions (hover) */}
                          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => openEdit(ex)}
                              className="rounded p-1 text-slate-600 hover:bg-slate-800 hover:text-slate-300 transition-colors active:scale-[0.98]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(ex.id)}
                              className="rounded p-1 text-slate-600 hover:bg-red-950/40 hover:text-red-400 transition-colors active:scale-[0.98]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Add form for this section */}
                    {isAddingHere && (
                      <div className={`rounded-xl border ${typeInfo.borderClass} bg-slate-900 p-4 mt-1`}>
                        <ExerciseForm
                          form={form}
                          setForm={setForm}
                          isPending={isPending}
                          onSubmit={handleSubmit}
                          onCancel={closeForm}
                          isEdit={false}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Inline form ──────────────────────────────────────────────────────────────

type ExForm = { name: string; sets: string; reps: string; exercise_type: ExerciseType; reference_url: string };

function ExerciseForm({
  form,
  setForm,
  isPending,
  onSubmit,
  onCancel,
  isEdit,
}: {
  form: ExForm;
  setForm: React.Dispatch<React.SetStateAction<ExForm>>;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  isEdit: boolean;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <input
        required
        autoFocus
        placeholder="Nome do exercício *"
        value={form.name}
        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
      />
      <div className="flex gap-3">
        <div className="flex flex-col gap-1 w-20">
          <label className="text-xs text-slate-500">Séries</label>
          <input
            type="number" min="1" required
            value={form.sets}
            onChange={(e) => setForm((f) => ({ ...f, sets: e.target.value }))}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          <label className="text-xs text-slate-500">Repetições</label>
          <input
            required placeholder="Ex: 10-12"
            value={form.reps}
            onChange={(e) => setForm((f) => ({ ...f, reps: e.target.value }))}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
      </div>
      <input
        type="url" placeholder="Link de referência (opcional)"
        value={form.reference_url}
        onChange={(e) => setForm((f) => ({ ...f, reference_url: e.target.value }))}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-slate-800 transition-colors active:scale-[0.98]">
          Cancelar
        </button>
        <button
          type="submit" disabled={isPending || !form.name.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]"
        >
          {isPending && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          <Check className="h-3.5 w-3.5" />
          {isEdit ? "Salvar" : "Adicionar"}
        </button>
      </div>
    </form>
  );
}
