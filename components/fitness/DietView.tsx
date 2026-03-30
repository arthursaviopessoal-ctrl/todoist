"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, ChevronDown, ChevronUp, X, Check, Copy, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  addMealItem,
  updateMealItem,
  deleteMealItem,
  addSubstitute,
  deleteSubstitute,
  copyDietFromSunday,
} from "@/lib/actions/fitness-actions";
import type { DietDayWithMeals, MealItemWithSubstitutes, MealType } from "@/types/fitness";

const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
// tab 0-6 → day_of_week 1-6,0; tab 7 → dow 7 (Padrão)
const TAB_TO_DOW = [1, 2, 3, 4, 5, 6, 0, 7];

const MEALS: { key: MealType; label: string; textColor: string; borderClass: string; dotColor: string }[] = [
  { key: "breakfast", label: "Café da Manhã", textColor: "text-amber-400",  borderClass: "border-amber-900/50",  dotColor: "bg-amber-400" },
  { key: "lunch",     label: "Almoço",        textColor: "text-emerald-400", borderClass: "border-emerald-900/50", dotColor: "bg-emerald-400" },
  { key: "snack",     label: "Lanche",        textColor: "text-sky-400",    borderClass: "border-sky-900/50",    dotColor: "bg-sky-400" },
  { key: "dinner",    label: "Jantar",        textColor: "text-violet-400", borderClass: "border-violet-900/50", dotColor: "bg-violet-400" },
];

interface DietViewProps {
  initialData: DietDayWithMeals[];
}

type ItemForm = { name: string; amount: string; measurement: "g" | "un" };
const EMPTY_ITEM: ItemForm = { name: "", amount: "", measurement: "g" };

function getCurrentDayTab(): number {
  const dow = new Date().getDay();
  const idx = TAB_TO_DOW.indexOf(dow);
  return idx === -1 ? 0 : idx;
}

export function DietView({ initialData }: DietViewProps) {
  const router = useRouter();
  const [selectedTab, setSelectedTab] = useState(getCurrentDayTab);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [addingTo, setAddingTo] = useState<MealType | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [addSubTo, setAddSubTo] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState<ItemForm>(EMPTY_ITEM);
  const [editForm, setEditForm] = useState<ItemForm>(EMPTY_ITEM);
  const [subForm, setSubForm] = useState({ name: "", grams: "" });
  const [isPending, startTransition] = useTransition();

  const dow = TAB_TO_DOW[selectedTab];
  const isPatternTab = dow === 7;
  const dayData = initialData.find((d) => d.day_of_week === dow);
  const items = dayData?.items ?? [];

  const patternData = initialData.find((d) => d.day_of_week === 7);
  const patternHasItems = (patternData?.items.length ?? 0) > 0;
  const showCopyBtn = !isPatternTab && patternHasItems;

  function getItemsForMeal(mealType: MealType): MealItemWithSubstitutes[] {
    return items.filter((i) => i.meal_type === mealType);
  }

  function toggleExpand(id: string) {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function openAddItem(meal: MealType) {
    setAddingTo(meal);
    setEditingItemId(null);
    setAddSubTo(null);
    setItemForm(EMPTY_ITEM);
  }

  function openEditItem(item: MealItemWithSubstitutes) {
    setEditingItemId(item.id);
    setAddingTo(null);
    setAddSubTo(null);
    setEditForm({ name: item.name, amount: item.grams ? String(item.grams) : "", measurement: (item.measurement as "g" | "un") ?? "g" });
  }

  function openAddSub(itemId: string) {
    setAddSubTo(itemId);
    setAddingTo(null);
    setEditingItemId(null);
    setSubForm({ name: "", grams: "" });
    setExpandedItems((prev) => new Set([...prev, itemId]));
  }

  function handleAddItem(e: React.FormEvent, mealType: MealType) {
    e.preventDefault();
    startTransition(async () => {
      await addMealItem(dow, mealType, {
        name: itemForm.name.trim(),
        grams: itemForm.amount ? Number(itemForm.amount) : undefined,
        measurement: itemForm.measurement,
      });
      setAddingTo(null);
      setItemForm(EMPTY_ITEM);
      router.refresh();
    });
  }

  function handleEditItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItemId) return;
    startTransition(async () => {
      await updateMealItem(editingItemId, {
        name: editForm.name.trim(),
        grams: editForm.amount ? Number(editForm.amount) : undefined,
        measurement: editForm.measurement,
      });
      setEditingItemId(null);
      router.refresh();
    });
  }

  function handleDeleteItem(id: string) {
    startTransition(async () => {
      await deleteMealItem(id);
      router.refresh();
    });
  }

  function handleAddSub(e: React.FormEvent, itemId: string) {
    e.preventDefault();
    startTransition(async () => {
      await addSubstitute(itemId, {
        name: subForm.name.trim(),
        grams: subForm.grams ? Number(subForm.grams) : undefined,
      });
      setAddSubTo(null);
      setSubForm({ name: "", grams: "" });
      router.refresh();
    });
  }

  function handleDeleteSub(id: string) {
    startTransition(async () => {
      await deleteSubstitute(id);
      router.refresh();
    });
  }

  function handleCopyFromPattern() {
    startTransition(async () => {
      await copyDietFromSunday(dow);
      router.refresh();
    });
  }

  return (
    <div className="flex h-full flex-col">
      {/* Day tabs */}
      <div className="flex gap-0.5 border-b border-slate-800 px-6 pt-3 overflow-x-auto">
        {DAYS.map((day, i) => {
          const active = i === selectedTab;
          const hasDow = TAB_TO_DOW[i];
          const hasData = initialData.some((d) => d.day_of_week === hasDow && d.items.length > 0);
          return (
            <button
              key={day}
              onClick={() => { setSelectedTab(i); setAddingTo(null); setEditingItemId(null); setAddSubTo(null); }}
              className={[
                "relative flex-shrink-0 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors active:scale-[0.98]",
                active ? "text-emerald-400 bg-slate-800 border-b-2 border-emerald-500"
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

        {/* Separator */}
        <div className="flex-shrink-0 w-px bg-slate-700 mx-1 my-2" />

        {/* Padrão tab */}
        {(() => {
          const active = selectedTab === 7;
          const hasData = initialData.some((d) => d.day_of_week === 7 && d.items.length > 0);
          return (
            <button
              onClick={() => { setSelectedTab(7); setAddingTo(null); setEditingItemId(null); setAddSubTo(null); }}
              className={[
                "relative flex-shrink-0 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors active:scale-[0.98]",
                active ? "text-amber-400 bg-slate-800 border-b-2 border-amber-500"
                       : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50",
              ].join(" ")}
            >
              Padrão
              {hasData && !active && (
                <span className="absolute top-2 right-1.5 h-1.5 w-1.5 rounded-full bg-amber-500" />
              )}
            </button>
          );
        })()}
      </div>

      {/* Meal grid */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6">
        {/* Copy from pattern banner */}
        {showCopyBtn && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-3 max-w-5xl">
            <p className="text-sm text-slate-500">
              Usar dieta padrão como base para este dia
            </p>
            <button
              onClick={handleCopyFromPattern}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50 transition-colors active:scale-[0.98] flex-shrink-0 ml-4"
            >
              {isPending
                ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                : <Copy className="h-3.5 w-3.5" />
              }
              Copiar dieta padrão
            </button>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 max-w-5xl">
          {MEALS.map(({ key, label, textColor, borderClass, dotColor }) => {
            const mealItems = getItemsForMeal(key);
            const isAdding = addingTo === key;

            return (
              <div key={key} className={`rounded-xl border bg-slate-900/60 ${borderClass}`}>
                {/* Meal header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                    <h3 className={`font-semibold text-sm ${textColor}`}>{label}</h3>
                    {mealItems.length > 0 && (
                      <span className="text-xs text-slate-600">{mealItems.length} {mealItems.length === 1 ? "item" : "itens"}</span>
                    )}
                  </div>
                  <button
                    onClick={() => isAdding ? setAddingTo(null) : openAddItem(key)}
                    className="rounded-lg p-1.5 text-slate-600 hover:text-emerald-400 transition-colors active:scale-[0.98]"
                  >
                    {isAdding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </button>
                </div>

                <div className="px-4 py-3 flex flex-col gap-1.5">
                  {mealItems.length === 0 && !isAdding && (
                    <p className="text-xs text-slate-700 py-1">Nenhum alimento cadastrado</p>
                  )}

                  {mealItems.map((item) => {
                    const expanded = expandedItems.has(item.id);
                    const isAddingSub = addSubTo === item.id;
                    const isEditing = editingItemId === item.id;

                    return (
                      <div key={item.id} className="rounded-lg border border-slate-800 bg-slate-950/60">
                        {isEditing ? (
                          /* Edit form */
                          <form onSubmit={handleEditItem} className="p-3 flex flex-col gap-2">
                            <input
                              required autoFocus
                              value={editForm.name}
                              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 outline-none focus:border-emerald-500 transition-colors"
                            />
                            <div className="flex gap-2 items-center">
                              <input
                                type="number" placeholder="Quantidade"
                                value={editForm.amount}
                                onChange={(e) => setEditForm((f) => ({ ...f, amount: e.target.value }))}
                                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
                              />
                              <div className="flex rounded-lg border border-slate-700 overflow-hidden flex-shrink-0">
                                {(["g", "un"] as const).map((m) => (
                                  <button key={m} type="button"
                                    onClick={() => setEditForm((f) => ({ ...f, measurement: m }))}
                                    className={`px-3 py-1.5 text-sm font-medium transition-colors ${editForm.measurement === m ? "bg-emerald-600 text-white" : "text-slate-500 bg-slate-900 hover:text-slate-300"}`}
                                  >{m}</button>
                                ))}
                              </div>
                              <button type="submit" disabled={isPending}
                                className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]">
                                <Check className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => setEditingItemId(null)}
                                className="rounded-lg p-2 text-slate-600 hover:text-slate-400 transition-colors active:scale-[0.98]">
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </form>
                        ) : (
                          /* Display row */
                          <div className="flex items-center gap-2 px-3 py-2">
                            <div className="flex-1 min-w-0 flex items-center gap-2">
                              <span className="text-sm text-slate-200 truncate">{item.name}</span>
                              {item.grams && (
                                <span className="flex-shrink-0 text-xs text-slate-500 bg-slate-800 rounded px-1.5 py-0.5">
                                  {item.grams}{item.measurement === "un" ? " un" : "g"}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-0.5 flex-shrink-0">
                              <button onClick={() => openAddSub(item.id)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-emerald-400 hover:bg-slate-800 transition-colors">
                                + sub
                              </button>
                              {item.substitutes.length > 0 && (
                                <button onClick={() => toggleExpand(item.id)}
                                  className="rounded p-1 text-slate-600 hover:text-slate-400 transition-colors active:scale-[0.98]">
                                  {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                </button>
                              )}
                              <button onClick={() => openEditItem(item)}
                                className="rounded p-1 text-slate-700 hover:text-slate-400 transition-colors active:scale-[0.98]">
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button onClick={() => handleDeleteItem(item.id)}
                                className="rounded p-1 text-slate-700 hover:text-red-400 transition-colors active:scale-[0.98]">
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Add substitute form */}
                        {isAddingSub && (
                          <form onSubmit={(e) => handleAddSub(e, item.id)}
                            className="border-t border-slate-800 px-3 py-2 flex gap-2 items-center">
                            <input required autoFocus placeholder="Nome do substituto *"
                              value={subForm.name}
                              onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
                              className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
                            />
                            <input type="number" placeholder="g"
                              value={subForm.grams}
                              onChange={(e) => setSubForm((f) => ({ ...f, grams: e.target.value }))}
                              className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
                            />
                            <button type="submit" disabled={isPending}
                              className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]">
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        )}

                        {/* Substitutes list */}
                        {expanded && item.substitutes.length > 0 && (
                          <div className="border-t border-slate-800/60 px-3 py-2 flex flex-col gap-1">
                            <p className="text-[10px] uppercase tracking-wider text-slate-600 mb-1">Substitutos</p>
                            {item.substitutes.map((sub) => (
                              <div key={sub.id} className="flex items-center gap-2 py-0.5">
                                <span className="text-slate-700 text-xs select-none">↳</span>
                                <span className="flex-1 text-xs text-slate-400 truncate">{sub.name}</span>
                                {sub.grams && (
                                  <span className="text-xs text-slate-600 bg-slate-800 rounded px-1.5 py-0.5 flex-shrink-0">{sub.grams}g</span>
                                )}
                                <button onClick={() => handleDeleteSub(sub.id)}
                                  className="rounded p-0.5 text-slate-700 hover:text-red-400 transition-colors active:scale-[0.98]">
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Add item form */}
                  {isAdding && (
                    <form onSubmit={(e) => handleAddItem(e, key)} className="flex flex-col gap-2 mt-1">
                      <input required autoFocus placeholder="Nome do alimento *"
                        value={itemForm.name}
                        onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
                      />
                      <div className="flex gap-2 items-center">
                        <input type="number" placeholder="Quantidade"
                          value={itemForm.amount}
                          onChange={(e) => setItemForm((f) => ({ ...f, amount: e.target.value }))}
                          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-emerald-500 transition-colors"
                        />
                        <div className="flex rounded-lg border border-slate-700 overflow-hidden flex-shrink-0">
                          {(["g", "un"] as const).map((m) => (
                            <button key={m} type="button"
                              onClick={() => setItemForm((f) => ({ ...f, measurement: m }))}
                              className={`px-3 py-2 text-sm font-medium transition-colors ${itemForm.measurement === m ? "bg-emerald-600 text-white" : "text-slate-500 hover:text-slate-300 bg-slate-950"}`}
                            >{m}</button>
                          ))}
                        </div>
                        <button type="submit" disabled={isPending}
                          className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]">
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
