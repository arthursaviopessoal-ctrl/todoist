"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import { Wallet, TrendingDown, AlertCircle, ShoppingBag, TrendingUp, Settings, X, Check, Pencil, Plus, Trash2 } from "lucide-react";
import {
  getFinancasHomeData,
  getAllCategories,
  upsertUserCategory,
  deleteUserCategory,
} from "@/lib/actions/financas-actions";
import { DEFAULT_CATEGORIES } from "@/lib/financas-constants";
import type { FinancasHomeData, UserCategory } from "@/lib/actions/financas-actions";

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// ─── Category Management Modal ────────────────────────────────────────────────

function CategoryModal({ onClose }: { onClose: () => void }) {
  const [categories, setCategories] = useState<UserCategory[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [, startTransition] = useTransition();

  const load = useCallback(async () => {
    const data = await getAllCategories();
    setCategories(data);
  }, []);

  useEffect(() => { load(); }, [load]);

  function startEdit(cat: UserCategory) {
    setEditingKey(cat.key);
    setEditLabel(cat.label);
  }

  function saveEdit(key: string) {
    if (!editLabel.trim()) return;
    startTransition(async () => {
      await upsertUserCategory(key, editLabel.trim());
      setEditingKey(null);
      load();
    });
  }

  function handleReset(key: string) {
    startTransition(async () => {
      await deleteUserCategory(key);
      load();
    });
  }

  function handleDelete(key: string) {
    startTransition(async () => {
      await deleteUserCategory(key);
      load();
    });
  }

  function handleAddNew() {
    const key = newKey.trim().toLowerCase().replace(/\s+/g, "_");
    if (!key || !newLabel.trim()) return;
    startTransition(async () => {
      await upsertUserCategory(key, newLabel.trim());
      setNewKey("");
      setNewLabel("");
      setShowNewForm(false);
      load();
    });
  }

  const defaultKeys = new Set(DEFAULT_CATEGORIES.map((c) => c.key));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-5 flex-shrink-0">
          <h3 className="text-base font-semibold text-zinc-100">Gerenciar categorias</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 pr-1">
          {categories.map((cat) => (
            <div key={cat.key} className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-800/40 px-3 py-2">
              {editingKey === cat.key ? (
                <>
                  <input
                    autoFocus
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveEdit(cat.key); if (e.key === "Escape") setEditingKey(null); }}
                    className="flex-1 bg-transparent text-sm text-zinc-100 outline-none border-b border-zinc-600 pb-0.5"
                  />
                  <button onClick={() => saveEdit(cat.key)} className="text-emerald-400 hover:text-emerald-300 p-0.5"><Check className="h-4 w-4" /></button>
                  <button onClick={() => setEditingKey(null)} className="text-zinc-500 p-0.5"><X className="h-4 w-4" /></button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm text-zinc-200">{cat.label}</span>
                  <span className="text-xs text-zinc-600 font-mono">{cat.key}</span>
                  <button onClick={() => startEdit(cat)} className="text-zinc-600 hover:text-zinc-300 p-0.5"><Pencil className="h-3.5 w-3.5" /></button>
                  {cat.isCustom ? (
                    <button onClick={() => handleDelete(cat.key)} className="text-zinc-600 hover:text-red-400 p-0.5"><Trash2 className="h-3.5 w-3.5" /></button>
                  ) : (
                    defaultKeys.has(cat.key) && (
                      <button
                        onClick={() => handleReset(cat.key)}
                        title="Restaurar nome original"
                        className="text-zinc-700 hover:text-zinc-500 p-0.5 text-xs"
                      >↩</button>
                    )
                  )}
                </>
              )}
            </div>
          ))}

          {showNewForm ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-700/50 bg-emerald-950/30 px-3 py-2">
              <input
                autoFocus
                placeholder="chave (ex: pets)"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                className="w-24 bg-transparent text-xs text-zinc-300 outline-none border-b border-zinc-600"
              />
              <input
                placeholder="Nome da categoria"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddNew(); if (e.key === "Escape") setShowNewForm(false); }}
                className="flex-1 bg-transparent text-sm text-zinc-100 outline-none border-b border-zinc-600"
              />
              <button onClick={handleAddNew} className="text-emerald-400 hover:text-emerald-300 p-0.5"><Check className="h-4 w-4" /></button>
              <button onClick={() => setShowNewForm(false)} className="text-zinc-500 p-0.5"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <button
              onClick={() => setShowNewForm(true)}
              className="flex items-center gap-2 rounded-lg border border-dashed border-zinc-700 px-3 py-2 text-sm text-zinc-600 hover:text-zinc-400 hover:border-zinc-500 transition-colors"
            >
              <Plus className="h-4 w-4" /> Nova categoria
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Category Ranking ─────────────────────────────────────────────────────────

function CategoryRanking({ breakdown }: { breakdown: FinancasHomeData["categoryBreakdown"] }) {
  const total = breakdown.reduce((s, c) => s + c.amount, 0);
  if (breakdown.length === 0) return null;

  const colors = [
    "#10b981", "#3b82f6", "#f59e0b", "#ef4444",
    "#8b5cf6", "#f97316", "#ec4899", "#06b6d4",
    "#84cc16", "#a78bfa", "#fb923c",
  ];

  return (
    <div>
      <div className="flex flex-col gap-2">
        {breakdown.map((cat, i) => {
          const pct = total > 0 ? (cat.amount / total) * 100 : 0;
          const color = colors[i % colors.length];
          return (
            <div key={cat.category}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-zinc-300">{cat.label}</span>
                <span className="text-sm font-semibold text-zinc-200">{fmt(cat.amount)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ElementType; label: string; value: string; sub?: string; color: string;
}) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: color + "20" }}>
          <Icon className="h-4 w-4" style={{ color }} />
        </div>
        <p className="text-xs text-zinc-500">{label}</p>
      </div>
      <p className="text-2xl font-bold text-zinc-100">{value}</p>
      {sub && <p className="text-xs text-zinc-600 mt-1">{sub}</p>}
    </div>
  );
}

export function HomeTab() {
  const [data, setData] = useState<FinancasHomeData | null>(null);
  const [showInvestments, setShowInvestments] = useState(false);
  const [showCategories, setShowCategories] = useState(false);

  const load = useCallback(async () => {
    const result = await getFinancasHomeData();
    setData(result);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!data) {
    return (
      <div className="flex items-center justify-center h-40">
        <p className="text-zinc-600 text-sm">Carregando...</p>
      </div>
    );
  }

  const totalDisplay = showInvestments ? data.totalChecking + data.totalInvestment : data.totalChecking;
  const monthlyCost = data.monthlyCardTotal + data.monthlyBillTotal;
  const now = new Date();
  const monthLabel = now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-6">
      {/* Saldo */}
      <div className="rounded-2xl border border-zinc-700 bg-zinc-800/40 p-5">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm text-zinc-400">Saldo disponível em conta</p>
          <button
            onClick={() => setShowInvestments((v) => !v)}
            className={["flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors",
              showInvestments ? "border-amber-600/50 bg-amber-600/20 text-amber-400" : "border-zinc-700 text-zinc-500 hover:text-zinc-300"].join(" ")}
          >
            <TrendingUp className="h-3 w-3" />
            {showInvestments ? "Com investimentos" : "Incluir investimentos"}
          </button>
        </div>
        <p className="text-4xl font-bold text-zinc-100">{fmt(totalDisplay)}</p>
        {showInvestments && (
          <p className="text-xs text-zinc-600 mt-1.5">{fmt(data.totalChecking)} em conta + {fmt(data.totalInvestment)} em investimentos</p>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard icon={TrendingDown} label={`Custo mensal — ${monthLabel}`} value={fmt(monthlyCost)}
          sub={`${fmt(data.monthlyCardTotal)} cartões + ${fmt(data.monthlyBillTotal)} contas`} color="#ef4444" />
        <StatCard icon={AlertCircle} label="Contas a pagar este mês" value={String(data.unpaidBills.length)}
          sub={data.unpaidBills.length > 0 ? `Total: ${fmt(data.unpaidBills.reduce((s, b) => s + Number(b.amount), 0))}` : "Tudo em dia!"} color="#f59e0b" />
        <StatCard icon={Wallet} label="Patrimônio total" value={fmt(data.totalChecking + data.totalInvestment)}
          sub={`${fmt(data.totalInvestment)} em investimentos`} color="#10b981" />
      </div>

      {/* Category ranking */}
      {data.categoryBreakdown.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-zinc-300">Gastos por categoria — {monthLabel}</h3>
            <button
              onClick={() => setShowCategories(true)}
              className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <Settings className="h-3.5 w-3.5" /> Gerenciar
            </button>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <CategoryRanking breakdown={data.categoryBreakdown} />
          </div>
        </div>
      )}

      {/* Unpaid bills */}
      {data.unpaidBills.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400" /> Contas a pagar
          </h3>
          <div className="flex flex-col gap-2">
            {data.unpaidBills.map((bill) => (
              <div key={bill.id} className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-zinc-100">{bill.name}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Vence dia {bill.due_day}
                    {bill.card && <span className="ml-2 text-zinc-600">• {bill.card.name}</span>}
                  </p>
                </div>
                <span className="text-sm font-semibold text-red-400">{fmt(Number(bill.amount))}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent purchases */}
      {data.recentPurchases.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-zinc-400" /> Últimas compras
          </h3>
          <div className="flex flex-col gap-2">
            {data.recentPurchases.map((p) => {
              const dateStr = new Date(p.purchase_date + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
                  <div className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: p.card_color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">{p.name}</p>
                    <p className="text-xs text-zinc-600 mt-0.5">{p.card_name} · {p.category} · {dateStr}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-zinc-200">{fmt(Number(p.total_amount))}</p>
                    {p.is_installment && <p className="text-xs text-zinc-600">{p.installments_count}x {fmt(Number(p.installment_amount))}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showCategories && <CategoryModal onClose={() => { setShowCategories(false); load(); }} />}
    </div>
  );
}
