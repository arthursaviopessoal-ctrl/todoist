"use client";

import { useState, useTransition, useEffect } from "react";
import { Plus, CreditCard, Trash2, ChevronRight, X, Check, Pencil, RefreshCw } from "lucide-react";
import { CurrencyInput } from "@/components/ui/CurrencyInput";

const INPUT_CLS = "w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500";
import {
  getCreditCardWithPurchases,
  getCardOutstandingBalance,
  getCardMonthTotal,
  createCreditCard,
  deleteCreditCard,
  createCardPurchase,
  updateCardPurchase,
  deleteCardPurchase,
  getAllCategories,
  fixInstallmentAmounts,
} from "@/lib/actions/financas-actions";
import type { UserCategory } from "@/lib/actions/financas-actions";
import type { CreditCard as CreditCardType, CreditCardWithPurchases, CardPurchase } from "@/types/database";

const CARD_COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#ef4444",
  "#8b5cf6", "#f97316", "#ec4899", "#06b6d4",
];

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function Toggle({ label, active, onToggle }: { label: string; active: boolean; onToggle: () => void }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <div onClick={onToggle} className={["w-10 h-5 rounded-full transition-colors relative flex-shrink-0", active ? "bg-emerald-600" : "bg-zinc-700"].join(" ")}>
        <span className={["absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform", active ? "translate-x-5" : "translate-x-0.5"].join(" ")} />
      </div>
      <span className="text-sm text-zinc-300">{label}</span>
    </label>
  );
}

// ─── Card Form ────────────────────────────────────────────────────────────────

function CardForm({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: "",
    limit_amount: "",
    best_purchase_day: "",
    due_day: "",
    color: CARD_COLORS[0],
  });

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createCreditCard({
        name: form.name,
        limit_amount: parseFloat(form.limit_amount),
        best_purchase_day: parseInt(form.best_purchase_day),
        due_day: parseInt(form.due_day),
        color: form.color,
      });
      onSave();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Novo cartão</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Nome do cartão</label>
            <input
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Nubank, Inter..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Limite (R$)</label>
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.limit_amount}
              onChange={(e) => set("limit_amount", e.target.value)}
              placeholder="5000.00"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Melhor dia de compra</label>
              <input
                required
                type="number"
                min="1"
                max="31"
                value={form.best_purchase_day}
                onChange={(e) => set("best_purchase_day", e.target.value)}
                placeholder="10"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Dia de vencimento</label>
              <input
                required
                type="number"
                min="1"
                max="31"
                value={form.due_day}
                onChange={(e) => set("due_day", e.target.value)}
                placeholder="17"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Cor</label>
            <div className="flex gap-2 flex-wrap">
              {CARD_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set("color", c)}
                  className="h-7 w-7 rounded-full border-2 transition-all"
                  style={{
                    backgroundColor: c,
                    borderColor: form.color === c ? "#fff" : "transparent",
                  }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Purchase Form (create + edit) ───────────────────────────────────────────

function PurchaseForm({
  cardId,
  editing,
  categories,
  onClose,
  onSave,
}: {
  cardId: string;
  editing?: CardPurchase;
  categories: UserCategory[];
  onClose: () => void;
  onSave: () => void;
}) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState<{
    name: string; place: string; category: string; total_amount: number | "";
    is_installment: boolean; is_recurring: boolean; installments_count: string; purchase_date: string;
  }>({
    name: editing?.name ?? "",
    place: editing?.place ?? "",
    category: editing?.category ?? "outro",
    total_amount: editing ? Number(editing.total_amount) : "",
    is_installment: editing?.is_installment ?? false,
    is_recurring: editing?.is_recurring ?? false,
    installments_count: editing ? String(editing.installments_count) : "1",
    purchase_date: editing?.purchase_date ?? new Date().toISOString().slice(0, 10),
  });

  function set(key: string, value: string | boolean) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggle(key: "is_installment" | "is_recurring") {
    setForm((f) => {
      const next = { ...f, [key]: !f[key] };
      if (key === "is_installment" && next.is_installment) next.is_recurring = false;
      if (key === "is_recurring" && next.is_recurring) next.is_installment = false;
      return next;
    });
  }

  const totalNum = form.total_amount === "" ? 0 : form.total_amount;
  const count = form.is_installment ? Math.max(parseInt(form.installments_count) || 1, 1) : 1;
  // Recurring: full amount charged every month. Installment: divided by count.
  const installmentAmount = form.is_recurring ? totalNum : totalNum / count;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        name: form.name,
        place: form.place || undefined,
        category: form.category,
        total_amount: totalNum,
        is_installment: form.is_installment,
        is_recurring: form.is_recurring,
        installments_count: form.is_recurring ? 999 : count,
        installment_amount: installmentAmount,
        purchase_date: form.purchase_date,
      };
      if (editing) {
        await updateCardPurchase(editing.id, payload);
      } else {
        await createCardPurchase({ card_id: cardId, ...payload });
      }
      onSave();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">{editing ? "Editar compra" : "Nova compra"}</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Nome da compra</label>
            <input required value={form.name} onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Mercado Livre..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Local (opcional)</label>
              <input value={form.place} onChange={(e) => set("place", e.target.value)}
                placeholder="Loja, site..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
              <select value={form.category} onChange={(e) => set("category", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                {categories.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Valor (R$){form.is_installment ? " total" : ""}</label>
              <CurrencyInput value={form.total_amount}
                onChange={(v) => setForm((f) => ({ ...f, total_amount: v }))} required className={INPUT_CLS} />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Data da compra</label>
              <input required type="date" value={form.purchase_date} onChange={(e) => set("purchase_date", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-col gap-2.5">
            <Toggle label="Parcelado" active={form.is_installment} onToggle={() => toggle("is_installment")} />
            <Toggle label="Recorrente (assinatura — não consome limite)" active={form.is_recurring} onToggle={() => toggle("is_recurring")} />
          </div>

          {form.is_installment && (
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Número de parcelas</label>
              <input type="number" min="2" max="48" value={form.installments_count}
                onChange={(e) => set("installments_count", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
              {installmentAmount > 0 && (
                <p className="text-xs text-zinc-500 mt-1">{count}x de {fmt(installmentAmount)}</p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">
              {editing ? "Salvar" : "Adicionar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Card Detail ──────────────────────────────────────────────────────────────

function CardDetail({
  card,
  month,
  year,
  outstanding,
  categories,
  onBack,
  onRefresh,
}: {
  card: CreditCardWithPurchases;
  month: number;
  year: number;
  outstanding: number;
  categories: UserCategory[];
  onBack: () => void;
  onRefresh: () => void;
}) {
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<CardPurchase | null>(null);
  const [, startTransition] = useTransition();

  const usedPercent = Math.min((outstanding / Number(card.limit_amount)) * 100, 100);
  const available = Math.max(0, Number(card.limit_amount) - outstanding);
  const monthName = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  // ── Filters ──
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterType, setFilterType] = useState<"all" | "installment" | "recurring" | "single">("all");
  const [sortOrder, setSortOrder] = useState<"default" | "desc" | "asc">("default");

  let filtered = [...card.purchases];
  if (filterCategory !== "all") filtered = filtered.filter((p) => p.category === filterCategory);
  if (filterType === "installment") filtered = filtered.filter((p) => p.is_installment);
  else if (filterType === "recurring") filtered = filtered.filter((p) => p.is_recurring);
  else if (filterType === "single") filtered = filtered.filter((p) => !p.is_installment && !p.is_recurring);
  if (sortOrder === "desc") filtered.sort((a, b) => Number(b.installment_amount) - Number(a.installment_amount));
  else if (sortOrder === "asc") filtered.sort((a, b) => Number(a.installment_amount) - Number(b.installment_amount));

  const monthTotal = filtered.reduce((sum, p) => sum + Number(p.installment_amount), 0);
  const isFiltered = filterCategory !== "all" || filterType !== "all" || sortOrder !== "default";

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteCardPurchase(id);
      onRefresh();
    });
  }

  const SEL = "rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-zinc-500 cursor-pointer";

  return (
    <div>
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-300 mb-4 transition-colors"
      >
        ← Voltar
      </button>

      <div className="rounded-2xl border border-zinc-800 p-5 mb-6" style={{ borderColor: card.color + "40" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-semibold text-zinc-100">{card.name}</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Melhor compra até dia {card.best_purchase_day} · Vence dia {card.due_day}
            </p>
          </div>
          <span
            className="text-xs font-medium px-2.5 py-1 rounded-full"
            style={{ backgroundColor: card.color + "20", color: card.color }}
          >
            {fmt(available)} disponível
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${usedPercent}%`, backgroundColor: usedPercent > 80 ? "#ef4444" : card.color }}
          />
        </div>
        <div className="flex justify-between text-xs text-zinc-600 mt-1.5">
          <span>{fmt(outstanding)} comprometido de {fmt(Number(card.limit_amount))}</span>
          <span>{usedPercent.toFixed(0)}% usado</span>
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <div>
          <h4 className="text-sm font-medium text-zinc-300 capitalize">{monthName}</h4>
          <p className="text-xs text-zinc-500 mt-0.5">
            Fatura do mês: <span className="font-semibold text-zinc-200">{fmt(card.purchases.reduce((s, p) => s + Number(p.installment_amount), 0))}</span>
          </p>
        </div>
        <button
          onClick={() => setShowPurchaseForm(true)}
          className="flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Nova compra
        </button>
      </div>

      {/* Filters */}
      {card.purchases.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={SEL}>
            <option value="all">Todas categorias</option>
            {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>

          <select value={filterType} onChange={(e) => setFilterType(e.target.value as typeof filterType)} className={SEL}>
            <option value="all">Todos os tipos</option>
            <option value="installment">Parceladas</option>
            <option value="recurring">Recorrentes</option>
            <option value="single">Avulsas</option>
          </select>

          <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)} className={SEL}>
            <option value="default">Ordem padrão</option>
            <option value="desc">Maior valor</option>
            <option value="asc">Menor valor</option>
          </select>

          {isFiltered && (
            <button
              onClick={() => { setFilterCategory("all"); setFilterType("all"); setSortOrder("default"); }}
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-32 text-center">
          <p className="text-zinc-500 text-sm">{card.purchases.length === 0 ? "Nenhuma compra neste mês." : "Nenhuma compra com esses filtros."}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((p) => (
            <PurchaseRow key={p.id} purchase={p} categories={categories} onDelete={handleDelete} onEdit={setEditingPurchase} />
          ))}
          <div className="flex justify-between items-center px-4 py-2.5 rounded-xl bg-zinc-800/60 mt-1">
            <span className="text-sm font-medium text-zinc-300">
              {isFiltered ? `Total filtrado (${filtered.length})` : "Total da fatura"}
            </span>
            <span className="text-sm font-semibold text-zinc-100">{fmt(monthTotal)}</span>
          </div>
        </div>
      )}

      {showPurchaseForm && (
        <PurchaseForm cardId={card.id} categories={categories} onClose={() => setShowPurchaseForm(false)} onSave={onRefresh} />
      )}
      {editingPurchase && (
        <PurchaseForm cardId={card.id} editing={editingPurchase} categories={categories} onClose={() => setEditingPurchase(null)} onSave={onRefresh} />
      )}
    </div>
  );
}

function PurchaseRow({
  purchase: p,
  categories,
  onDelete,
  onEdit,
}: {
  purchase: CardPurchase;
  categories: UserCategory[];
  onDelete: (id: string) => void;
  onEdit: (p: CardPurchase) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const categoryLabel = categories.find((c) => c.key === p.category)?.label ?? p.category;
  const dateStr = new Date(p.purchase_date + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

  return (
    <div className="group flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-zinc-100 truncate">{p.name}</p>
          {p.is_recurring && (
            <span className="flex items-center gap-0.5 text-xs text-violet-400 flex-shrink-0">
              <RefreshCw className="h-3 w-3" /> recorrente
            </span>
          )}
          {p.is_installment && (
            <span className="text-xs text-zinc-500 flex-shrink-0">{p.installments_count}x</span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-zinc-600">{categoryLabel}</span>
          {p.place && <span className="text-xs text-zinc-700">· {p.place}</span>}
          <span className="text-xs text-zinc-700">· {dateStr}</span>
        </div>
      </div>
      <span className="text-sm font-medium text-zinc-200 flex-shrink-0">
        {fmt(Number(p.installment_amount))}
        {p.is_installment && <span className="text-xs text-zinc-500 ml-1">/parc.</span>}
      </span>
      {confirm ? (
        <div className="flex items-center gap-1">
          <button onClick={() => onDelete(p.id)} className="text-red-400 hover:text-red-300 p-1"><Check className="h-4 w-4" /></button>
          <button onClick={() => setConfirm(false)} className="text-zinc-500 hover:text-zinc-300 p-1"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
          <button onClick={() => onEdit(p)} className="text-zinc-600 hover:text-zinc-300 p-1"><Pencil className="h-4 w-4" /></button>
          <button onClick={() => setConfirm(true)} className="text-zinc-600 hover:text-red-400 p-1"><Trash2 className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}

// ─── Main Tab ─────────────────────────────────────────────────────────────────

export function CartoesTab({ cards }: { cards: CreditCardType[] }) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [selectedCard, setSelectedCard] = useState<CreditCardWithPurchases | null>(null);
  const [selectedOutstanding, setSelectedOutstanding] = useState(0);
  const [outstandingMap, setOutstandingMap] = useState<Record<string, number>>({});
  const [monthTotalMap, setMonthTotalMap] = useState<Record<string, number>>({});
  const [showForm, setShowForm] = useState(false);
  const [localCards, setLocalCards] = useState(cards);
  const [categories, setCategories] = useState<UserCategory[]>([]);
  const [, startTransition] = useTransition();

  function loadCardMaps(cardList: CreditCardType[], m: number, y: number) {
    startTransition(async () => {
      const outstanding: Record<string, number> = {};
      const monthTotals: Record<string, number> = {};
      for (const c of cardList) {
        [outstanding[c.id], monthTotals[c.id]] = await Promise.all([
          getCardOutstandingBalance(c.id),
          getCardMonthTotal(c.id, m, y),
        ]);
      }
      setOutstandingMap(outstanding);
      setMonthTotalMap(monthTotals);
    });
  }

  // Initial load + fix any incorrectly stored installment_amount values
  useEffect(() => {
    fixInstallmentAmounts().then(() => loadCardMaps(cards, month, year));
    getAllCategories().then(setCategories);
  }, []);

  function navigateMonth(dir: 1 | -1) {
    const d = new Date(year, month - 1 + dir, 1);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    setMonth(m);
    setYear(y);
    loadCardMaps(localCards, m, y);
    if (selectedCard) loadCard(selectedCard.id, m, y);
  }

  function loadCard(id: string, m = month, y = year) {
    startTransition(async () => {
      const [data, outstanding, monthTotal] = await Promise.all([
        getCreditCardWithPurchases(id, m, y),
        getCardOutstandingBalance(id),
        getCardMonthTotal(id, m, y),
      ]);
      if (data) setSelectedCard(data);
      setSelectedOutstanding(outstanding);
      setOutstandingMap((prev) => ({ ...prev, [id]: outstanding }));
      setMonthTotalMap((prev) => ({ ...prev, [id]: monthTotal }));
    });
  }

  function refreshCards() {
    startTransition(async () => {
      const { getCreditCards } = await import("@/lib/actions/financas-actions");
      const data = await getCreditCards();
      setLocalCards(data);
      loadCardMaps(data, month, year);
    });
  }

  function handleDeleteCard(id: string) {
    startTransition(async () => {
      await deleteCreditCard(id);
      refreshCards();
    });
  }

  const monthName = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  if (selectedCard) {
    return (
      <CardDetail
        card={selectedCard}
        month={month}
        year={year}
        outstanding={selectedOutstanding}
        categories={categories}
        onBack={() => setSelectedCard(null)}
        onRefresh={() => loadCard(selectedCard.id)}
      />
    );
  }

  return (
    <div>
      {/* Month navigator */}
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => navigateMonth(-1)} className="text-zinc-500 hover:text-zinc-200 px-2 py-1 rounded-lg hover:bg-zinc-800 transition-colors">
          ←
        </button>
        <span className="text-sm font-medium text-zinc-300 capitalize">{monthName}</span>
        <button onClick={() => navigateMonth(1)} className="text-zinc-500 hover:text-zinc-200 px-2 py-1 rounded-lg hover:bg-zinc-800 transition-colors">
          →
        </button>
      </div>

      {/* Card list */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {localCards.map((card) => (
          <CardListItem
            key={card.id}
            card={card}
            outstanding={outstandingMap[card.id] ?? 0}
            monthTotal={monthTotalMap[card.id] ?? 0}
            onSelect={() => loadCard(card.id)}
            onDelete={() => handleDeleteCard(card.id)}
          />
        ))}

        <button
          onClick={() => setShowForm(true)}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 p-6 text-zinc-600 hover:border-zinc-500 hover:text-zinc-400 transition-colors min-h-[120px]"
        >
          <Plus className="h-6 w-6" />
          <span className="text-sm">Novo cartão</span>
        </button>
      </div>

      {showForm && (
        <CardForm
          onClose={() => setShowForm(false)}
          onSave={refreshCards}
        />
      )}
    </div>
  );
}

function CardListItem({
  card,
  outstanding,
  monthTotal,
  onSelect,
  onDelete,
}: {
  card: CreditCardType;
  outstanding: number;
  monthTotal: number;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const usedPercent = Math.min((outstanding / Number(card.limit_amount)) * 100, 100);
  const available = Math.max(0, Number(card.limit_amount) - outstanding);

  return (
    <div
      className="relative group rounded-2xl border p-5 cursor-pointer hover:opacity-90 transition-opacity"
      style={{ borderColor: card.color + "50", backgroundColor: card.color + "10" }}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" style={{ color: card.color }} />
          <span className="font-medium text-zinc-100">{card.name}</span>
        </div>
        <ChevronRight className="h-4 w-4 text-zinc-600" />
      </div>
      <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden mb-1.5">
        <div
          className="h-full rounded-full"
          style={{ width: `${usedPercent}%`, backgroundColor: usedPercent > 80 ? "#ef4444" : card.color }}
        />
      </div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-zinc-500">{fmt(available)} disponível</span>
        <span className="text-zinc-600">{usedPercent.toFixed(0)}%</span>
      </div>
      <div className="flex items-center justify-between mt-2">
        <p className="text-xs text-zinc-700">
          Vence dia {card.due_day} · Melhor até dia {card.best_purchase_day}
        </p>
        <span className="text-xs font-semibold" style={{ color: monthTotal > 0 ? card.color : "#52525b" }}>
          {monthTotal > 0 ? `Fatura: ${fmt(monthTotal)}` : "Sem fatura"}
        </span>
      </div>

      {confirm ? (
        <div
          className="absolute bottom-3 right-3 flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={onDelete} className="text-red-400 hover:text-red-300 p-1">
            <Check className="h-4 w-4" />
          </button>
          <button onClick={() => setConfirm(false)} className="text-zinc-500 p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          onClick={(e) => { e.stopPropagation(); setConfirm(true); }}
          className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all p-1"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
