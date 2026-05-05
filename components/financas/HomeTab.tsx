"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import { Wallet, TrendingDown, AlertCircle, ShoppingBag, TrendingUp, Settings, X, Check, Pencil, Plus, Trash2, ArrowDownLeft, ArrowUpRight, CreditCard } from "lucide-react";
import {
  getFinancasHomeData,
  getAllCategories,
  upsertUserCategory,
  deleteUserCategory,
  getBankAccounts,
  createBankTransaction,
  createCardPurchase,
  getCreditCards,
} from "@/lib/actions/financas-actions";
import type { UserCategory } from "@/lib/actions/financas-actions";
import { DEFAULT_CATEGORIES } from "@/lib/financas-constants";
import type { FinancasHomeData } from "@/lib/actions/financas-actions";
import type { BankAccount, CreditCard as CreditCardType } from "@/types/database";
import { CurrencyInput } from "@/components/ui/CurrencyInput";

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const INPUT_CLS = "w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500";

// ─── Quick Add Modal ──────────────────────────────────────────────────────────

type QuickMode = "in" | "debit" | "card";

function QuickAddModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: () => void;
}) {
  const [, startTransition] = useTransition();
  const [mode, setMode] = useState<QuickMode>("debit");
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [cards, setCards] = useState<CreditCardType[]>([]);
  const [categories, setCategories] = useState<UserCategory[]>([]);

  // Debit / Entrada fields
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("outro");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  // Card fields
  const [cardId, setCardId] = useState("");
  const [cardCategory, setCardCategory] = useState("outro");
  const [cardAmount, setCardAmount] = useState<number | "">("");
  const [cardName, setCardName] = useState("");
  const [cardDate, setCardDate] = useState(new Date().toISOString().slice(0, 10));
  const [isInstallment, setIsInstallment] = useState(false);
  const [installments, setInstallments] = useState("1");

  useEffect(() => {
    Promise.all([getBankAccounts(), getAllCategories()]).then(([accs, cats]) => {
      setAccounts(accs);
      setCategories(cats);
      if (accs.length > 0) setAccountId(accs[0].id);
    });
  }, []);

  // Fetch cards when card mode is selected
  useEffect(() => {
    if (mode === "card" && cards.length === 0) {
      getCreditCards().then((c) => {
        setCards(c);
        if (c.length > 0) setCardId(c[0].id);
      });
    }
  }, [mode]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      if (mode === "in" || mode === "debit") {
        if (!accountId || amount === "") return;
        await createBankTransaction({
          account_id: accountId,
          type: mode === "in" ? "in" : "out",
          amount: amount as number,
          description,
          date,
          category: mode === "debit" ? category : "outro",
        });
      } else if (mode === "card") {
        if (!cardId || cardAmount === "" || !cardName) return;
        const total = cardAmount as number;
        const count = isInstallment ? Math.max(parseInt(installments) || 1, 1) : 1;
        await createCardPurchase({
          card_id: cardId,
          name: cardName,
          category: cardCategory,
          total_amount: total,
          is_installment: isInstallment,
          is_recurring: false,
          installments_count: count,
          installment_amount: total / count,
          purchase_date: cardDate,
        });
      }
      onSave();
      onClose();
    });
  }

  const MODES: { id: QuickMode; label: string; icon: React.ElementType }[] = [
    { id: "in", label: "Entrada", icon: ArrowDownLeft },
    { id: "debit", label: "Débito", icon: ArrowUpRight },
    { id: "card", label: "Cartão", icon: CreditCard },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Nova movimentação</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>

        {/* Mode tabs */}
        <div className="flex rounded-lg border border-zinc-700 overflow-hidden mb-4">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={["flex-1 py-2 text-xs font-medium transition-colors flex items-center justify-center gap-1.5",
                mode === id
                  ? id === "in" ? "bg-emerald-600/30 text-emerald-400" : id === "debit" ? "bg-red-600/30 text-red-400" : "bg-blue-600/30 text-blue-400"
                  : "text-zinc-500 hover:text-zinc-300"].join(" ")}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {(mode === "in" || mode === "debit") && (
            <>
              {accounts.length > 1 && (
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Conta</label>
                  <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={INPUT_CLS}>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} — {a.bank_name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Descrição</label>
                <input required value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder={mode === "in" ? "Ex: Salário, Freela..." : "Ex: Mercado, Farmácia..."}
                  className={INPUT_CLS} />
              </div>
              {mode === "debit" && (
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className={INPUT_CLS}>
                    {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
                  <CurrencyInput value={amount} onChange={setAmount} required className={INPUT_CLS} />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Data</label>
                  <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT_CLS} />
                </div>
              </div>
            </>
          )}

          {mode === "card" && (
            <>
              {cards.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-4">Nenhum cartão cadastrado.</p>
              ) : (
                <>
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Cartão</label>
                    <select value={cardId} onChange={(e) => setCardId(e.target.value)} className={INPUT_CLS}>
                      {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Nome da compra</label>
                    <input required value={cardName} onChange={(e) => setCardName(e.target.value)}
                      placeholder="Ex: iFood, Mercado Livre..." className={INPUT_CLS} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
                      <select value={cardCategory} onChange={(e) => setCardCategory(e.target.value)} className={INPUT_CLS}>
                        {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-zinc-400 mb-1 block">Data</label>
                      <input required type="date" value={cardDate} onChange={(e) => setCardDate(e.target.value)} className={INPUT_CLS} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
                      <CurrencyInput value={cardAmount} onChange={setCardAmount} required className={INPUT_CLS} />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-400 mb-1 block">Parcelas</label>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setIsInstallment((v) => !v)}
                          className={["text-xs px-2 py-1.5 rounded-lg border transition-colors flex-shrink-0",
                            isInstallment ? "border-blue-600/50 bg-blue-600/20 text-blue-400" : "border-zinc-700 text-zinc-500"].join(" ")}>
                          {isInstallment ? "Sim" : "Não"}
                        </button>
                        {isInstallment && (
                          <input type="number" min="2" max="48" value={installments}
                            onChange={(e) => setInstallments(e.target.value)}
                            className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Registrar</button>
          </div>
        </form>
      </div>
    </div>
  );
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
  const [showQuickAdd, setShowQuickAdd] = useState(false);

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
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowInvestments((v) => !v)}
              className={["flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors",
                showInvestments ? "border-amber-600/50 bg-amber-600/20 text-amber-400" : "border-zinc-700 text-zinc-500 hover:text-zinc-300"].join(" ")}
            >
              <TrendingUp className="h-3 w-3" />
              {showInvestments ? "Com investimentos" : "Incluir investimentos"}
            </button>
            <button
              onClick={() => setShowQuickAdd(true)}
              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-emerald-700 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition-colors"
            >
              <Plus className="h-3 w-3" /> Nova movimentação
            </button>
          </div>
        </div>
        <p className="text-4xl font-bold text-zinc-100">{fmt(totalDisplay)}</p>
        {showInvestments && (
          <p className="text-xs text-zinc-600 mt-1.5">{fmt(data.totalChecking)} em conta + {fmt(data.totalInvestment)} em investimentos</p>
        )}
      </div>

      {/* Fatura do mês */}
      {data.monthlyCardTotal > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500">Fatura total dos cartões — {monthLabel}</p>
            <p className="text-2xl font-bold text-zinc-100 mt-0.5">{fmt(data.monthlyCardTotal)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-zinc-600">Contas fixas</p>
            <p className="text-sm font-semibold text-zinc-400">{fmt(data.monthlyBillTotal)}</p>
            <p className="text-xs text-zinc-700 mt-1">Total: {fmt(monthlyCost)}</p>
          </div>
        </div>
      )}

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
      {showQuickAdd && <QuickAddModal onClose={() => setShowQuickAdd(false)} onSave={load} />}
    </div>
  );
}
