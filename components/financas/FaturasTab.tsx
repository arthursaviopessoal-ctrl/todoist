"use client";

import { useState, useTransition, useEffect, useCallback } from "react";
import { Plus, X, Check, Trash2, CreditCard, CheckCircle2, Circle, Pencil, Banknote } from "lucide-react";
import {
  getBillsForMonth,
  getCardMonthTotal,
  createBill,
  updateBill,
  deleteBill,
  payBill,
  unpayBill,
  payCardBill,
  getAllCategories,
} from "@/lib/actions/financas-actions";
import { useUndoRedo } from "@/contexts/UndoRedoContext";
import type { UserCategory } from "@/lib/actions/financas-actions";
import type { BillWithPayments, Bill, BankAccount, CreditCard as CreditCardType } from "@/types/database";
import { BILL_RECURRENCE_LABELS } from "@/types/database";
import { CurrencyInput } from "@/components/ui/CurrencyInput";

const INPUT_CLS = "w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500";

const RECURRENCE_OPTIONS = [
  "monthly", "bimonthly", "quarterly", "semiannual", "annual", "once",
] as const;

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// ─── Bill Form ────────────────────────────────────────────────────────────────

function BillForm({
  onClose,
  onSave,
  cards,
  categories,
}: {
  onClose: () => void;
  onSave: () => void;
  cards: CreditCardType[];
  categories: UserCategory[];
}) {
  const [, startTransition] = useTransition();
  const [isCardBill, setIsCardBill] = useState(false);
  const [form, setForm] = useState<{
    name: string; category: string; amount: number | ""; due_day: string;
    recurrence: typeof RECURRENCE_OPTIONS[number]; card_id: string;
  }>({
    name: "", category: "outro", amount: "", due_day: "",
    recurrence: "monthly", card_id: "",
  });

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createBill({
        name: form.name,
        category: form.category,
        amount: isCardBill ? 0 : (form.amount === "" ? 0 : form.amount),
        due_day: parseInt(form.due_day),
        recurrence: form.recurrence,
        card_id: isCardBill ? form.card_id || null : null,
      });
      onSave();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Nova conta</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {cards.length > 0 && (
            <div className="flex rounded-lg border border-zinc-700 overflow-hidden">
              <button type="button" onClick={() => setIsCardBill(false)}
                className={["flex-1 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-1.5",
                  !isCardBill ? "bg-zinc-700 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"].join(" ")}>
                Conta manual
              </button>
              <button type="button" onClick={() => setIsCardBill(true)}
                className={["flex-1 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-1.5",
                  isCardBill ? "bg-zinc-700 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"].join(" ")}>
                <CreditCard className="h-3.5 w-3.5" /> Fatura de cartão
              </button>
            </div>
          )}

          {isCardBill ? (
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Cartão</label>
              <select required value={form.card_id} onChange={(e) => set("card_id", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                <option value="">Selecione o cartão</option>
                {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <p className="text-xs text-zinc-600 mt-1">O valor será calculado automaticamente pela fatura do mês.</p>
            </div>
          ) : (
            <>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Nome</label>
                <input required value={form.name} onChange={(e) => set("name", e.target.value)}
                  placeholder="Ex: Energia, Internet, Aluguel..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
                  <select value={form.category} onChange={(e) => set("category", e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                    {categories.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
                  <CurrencyInput value={form.amount}
                    onChange={(v) => setForm((f) => ({ ...f, amount: v }))} required className={INPUT_CLS} />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Dia de vencimento</label>
              <input required type="number" min="1" max="31" value={form.due_day}
                onChange={(e) => set("due_day", e.target.value)}
                placeholder="10"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Recorrência</label>
              <select value={form.recurrence} onChange={(e) => set("recurrence", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                {RECURRENCE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{BILL_RECURRENCE_LABELS[r]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Pay Modal ────────────────────────────────────────────────────────────────

function PayModal({
  bill,
  amount,
  month,
  year,
  accounts,
  onClose,
  onSave,
}: {
  bill: BillWithPayments;
  amount: number;
  month: number;
  year: number;
  accounts: BankAccount[];
  onClose: () => void;
  onSave: () => void;
}) {
  const [, startTransition] = useTransition();
  const [accountId, setAccountId] = useState("none");
  const [customAmount, setCustomAmount] = useState<number | "">(amount);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await payBill({
        bill_id: bill.id,
        month,
        year,
        amount_paid: customAmount === "" ? 0 : customAmount,
        account_id: accountId === "none" ? null : accountId,
        bill_name: bill.name,
      });
      onSave();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Pagar conta</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <p className="text-sm text-zinc-400 mb-4">{bill.name}</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Valor pago (R$)</label>
            <CurrencyInput value={customAmount} onChange={setCustomAmount} required className={INPUT_CLS} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Debitar de</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
              <option value="none">Não debitar de nenhuma conta</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} — {a.bank_name} ({fmt(Number(a.checking_balance))})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">
              Confirmar pagamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Pay Card Bill Modal ──────────────────────────────────────────────────────

function PayCardBillModal({
  cardId,
  cardName,
  total,
  month,
  year,
  accounts,
  onClose,
  onSave,
}: {
  cardId: string;
  cardName: string;
  total: number;
  month: number;
  year: number;
  accounts: BankAccount[];
  onClose: () => void;
  onSave: () => void;
}) {
  const [, startTransition] = useTransition();
  const [accountId, setAccountId] = useState("none");
  const [customAmount, setCustomAmount] = useState<number | "">(total);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await payCardBill(
        cardId,
        month,
        year,
        accountId === "none" ? null : accountId,
        customAmount === "" ? 0 : customAmount
      );
      onSave();
      onClose();
    });
  }

  const monthName = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-zinc-100">Pagar fatura</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <p className="text-sm text-zinc-400 mb-1">{cardName}</p>
        <p className="text-xs text-zinc-600 mb-5 capitalize">{monthName}</p>

        <div className="rounded-lg border border-zinc-800 bg-zinc-800/40 p-3 mb-5 text-xs text-zinc-500 space-y-1">
          <p>Compras avulsas serão removidas da fatura.</p>
          <p>Parcelas terão a parcela do mês abatida do total.</p>
          <p>Compras recorrentes continuarão na próxima fatura.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Valor pago (R$)</label>
            <CurrencyInput value={customAmount} onChange={setCustomAmount} required className={INPUT_CLS} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Debitar de</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
              <option value="none">Não debitar de nenhuma conta</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} — {a.bank_name} ({fmt(Number(a.checking_balance))})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">
              <Banknote className="h-4 w-4" />
              Pagar fatura
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Bill Row ─────────────────────────────────────────────────────────────────

function BillRow({
  bill,
  month,
  year,
  accounts,
  cardTotal,
  categories,
  onRefresh,
}: {
  bill: BillWithPayments;
  month: number;
  year: number;
  accounts: BankAccount[];
  cardTotal: number;
  categories: UserCategory[];
  onRefresh: () => void;
}) {
  const [showPay, setShowPay] = useState(false);
  const [showPayCardBill, setShowPayCardBill] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [, startTransition] = useTransition();
  const { push: pushUndo } = useUndoRedo();

  const payment = bill.payments[0];
  const isPaid = payment?.is_paid ?? false;
  const isCardBill = !!bill.card_id;
  const displayAmount = isCardBill ? cardTotal : Number(bill.amount);
  const categoryLabel = categories.find((c) => c.key === bill.category)?.label ?? bill.category;

  function handleUnpay() {
    startTransition(async () => {
      await unpayBill(bill.id, month, year);
      onRefresh();
    });
  }

  function handlePayBillClick() {
    if (isCardBill) {
      setShowPayCardBill(true);
    } else {
      setShowPay(true);
    }
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteBill(bill.id);
      onRefresh();
    });
  }

  return (
    <>
      <div className={["group flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors",
        isPaid ? "border-zinc-800/50 bg-zinc-900/40 opacity-60" : "border-zinc-800 bg-zinc-900"].join(" ")}>
        <button
          onClick={() => isPaid ? handleUnpay() : handlePayBillClick()}
          className="flex-shrink-0 transition-colors"
          title={isPaid ? "Marcar como não pago" : isCardBill ? "Pagar fatura do cartão" : "Marcar como pago"}
        >
          {isPaid
            ? <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            : <Circle className="h-5 w-5 text-zinc-600 hover:text-emerald-400" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className={["text-sm font-medium truncate", isPaid ? "line-through text-zinc-500" : "text-zinc-100"].join(" ")}>
              {bill.name || bill.card?.name}
              {isCardBill && <span className="ml-1.5 text-xs text-zinc-600">(fatura)</span>}
            </p>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-zinc-600">{categoryLabel}</span>
            <span className="text-xs text-zinc-700">· vence dia {bill.due_day}</span>
            <span className="text-xs text-zinc-700">· {BILL_RECURRENCE_LABELS[bill.recurrence]}</span>
          </div>
        </div>

        <div className="text-right flex-shrink-0">
          <p className={["text-sm font-semibold", isPaid ? "text-zinc-500" : "text-zinc-100"].join(" ")}>
            {isCardBill && displayAmount === 0 ? <span className="text-xs text-zinc-600">sem compras</span> : fmt(displayAmount)}
          </p>
          {isPaid && payment?.amount_paid && (
            <p className="text-xs text-emerald-600">pago {fmt(Number(payment.amount_paid))}</p>
          )}
        </div>

        {showDelete ? (
          <div className="flex items-center gap-1">
            <button onClick={handleDelete} className="text-red-400 hover:text-red-300 p-1"><Check className="h-4 w-4" /></button>
            <button onClick={() => setShowDelete(false)} className="text-zinc-500 p-1"><X className="h-4 w-4" /></button>
          </div>
        ) : (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
            {isCardBill && !isPaid && (
              <button
                onClick={() => setShowPayCardBill(true)}
                className="flex items-center gap-1 rounded-lg border border-emerald-700/50 bg-emerald-600/10 px-2 py-1 text-xs font-medium text-emerald-400 hover:bg-emerald-600/20 transition-colors"
              >
                <Banknote className="h-3.5 w-3.5" />
                Pagar fatura
              </button>
            )}
            {!isCardBill && (
              <button onClick={() => setShowEdit(true)} className="text-zinc-600 hover:text-zinc-300 p-1"><Pencil className="h-4 w-4" /></button>
            )}
            <button onClick={() => setShowDelete(true)} className="text-zinc-600 hover:text-red-400 p-1"><Trash2 className="h-4 w-4" /></button>
          </div>
        )}
      </div>

      {showPay && (
        <PayModal bill={bill} amount={displayAmount} month={month} year={year} accounts={accounts}
          onClose={() => setShowPay(false)}
          onSave={() => {
            pushUndo({
              label: `Pagar "${bill.name}"`,
              undo: async () => { await unpayBill(bill.id, month, year); },
              redo: async () => { /* re-open modal */ },
            });
            onRefresh();
          }} />
      )}
      {showPayCardBill && bill.card_id && (
        <PayCardBillModal
          cardId={bill.card_id}
          cardName={bill.card?.name ?? bill.name}
          total={cardTotal}
          month={month}
          year={year}
          accounts={accounts}
          onClose={() => setShowPayCardBill(false)}
          onSave={() => { onRefresh(); }}
        />
      )}
      {showEdit && (
        <BillEditForm bill={bill} categories={categories} onClose={() => setShowEdit(false)} onSave={onRefresh} />
      )}
    </>
  );
}

// ─── Bill Edit Form ───────────────────────────────────────────────────────────

function BillEditForm({ bill, categories, onClose, onSave }: { bill: BillWithPayments; categories: UserCategory[]; onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState<{
    name: string; category: string; amount: number | ""; due_day: string; recurrence: Bill["recurrence"];
  }>({
    name: bill.name, category: bill.category,
    amount: Number(bill.amount), due_day: String(bill.due_day), recurrence: bill.recurrence,
  });

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await updateBill(bill.id, {
        name: form.name,
        category: form.category,
        amount: form.amount === "" ? 0 : form.amount,
        due_day: parseInt(form.due_day),
        recurrence: form.recurrence as Bill["recurrence"],
      });
      onSave();
      onClose();
    });
  }

  const RECURRENCE_OPTIONS = ["monthly", "bimonthly", "quarterly", "semiannual", "annual", "once"] as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Editar conta</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Nome</label>
            <input required value={form.name} onChange={(e) => set("name", e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
              <select value={form.category} onChange={(e) => set("category", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
              <CurrencyInput value={form.amount}
                onChange={(v) => setForm((f) => ({ ...f, amount: v }))} required className={INPUT_CLS} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Dia de vencimento</label>
              <input required type="number" min="1" max="31" value={form.due_day} onChange={(e) => set("due_day", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Recorrência</label>
              <select value={form.recurrence} onChange={(e) => set("recurrence", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                {RECURRENCE_OPTIONS.map((r) => <option key={r} value={r}>{BILL_RECURRENCE_LABELS[r]}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main Tab ─────────────────────────────────────────────────────────────────

export function FaturasTab({
  accounts,
  cards,
}: {
  accounts: BankAccount[];
  cards: CreditCardType[];
}) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [bills, setBills] = useState<BillWithPayments[]>([]);
  const [cardTotals, setCardTotals] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [categories, setCategories] = useState<UserCategory[]>([]);
  const [, startTransition] = useTransition();

  useEffect(() => { getAllCategories().then(setCategories); }, []);

  const load = useCallback((m: number, y: number) => {
    startTransition(async () => {
      setLoading(true);
      const data = await getBillsForMonth(m, y);
      setBills(data);

      const totals: Record<string, number> = {};
      for (const b of data) {
        if (b.card_id) {
          totals[b.card_id] = await getCardMonthTotal(b.card_id, m, y);
        }
      }
      setCardTotals(totals);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    load(month, year);
  }, [month, year, load]);

  function navigateMonth(dir: 1 | -1) {
    const d = new Date(year, month - 1 + dir, 1);
    setMonth(d.getMonth() + 1);
    setYear(d.getFullYear());
  }

  const totalPending = bills
    .filter((b) => !(b.payments[0]?.is_paid))
    .reduce((sum, b) => sum + (b.card_id ? (cardTotals[b.card_id] ?? 0) : Number(b.amount)), 0);

  const totalPaid = bills
    .filter((b) => b.payments[0]?.is_paid)
    .reduce((sum, b) => sum + Number(b.payments[0]?.amount_paid ?? 0), 0);

  const monthName = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div>
      {/* Month navigator */}
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => navigateMonth(-1)} className="text-zinc-500 hover:text-zinc-200 px-2 py-1 rounded-lg hover:bg-zinc-800 transition-colors">←</button>
        <span className="text-sm font-medium text-zinc-300 capitalize">{monthName}</span>
        <button onClick={() => navigateMonth(1)} className="text-zinc-500 hover:text-zinc-200 px-2 py-1 rounded-lg hover:bg-zinc-800 transition-colors">→</button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
          <p className="text-xs text-zinc-500 mb-1">A pagar</p>
          <p className="text-xl font-semibold text-red-400">{fmt(totalPending)}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
          <p className="text-xs text-zinc-500 mb-1">Pago</p>
          <p className="text-xl font-semibold text-emerald-400">{fmt(totalPaid)}</p>
        </div>
      </div>

      {/* Bills list */}
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium text-zinc-400">
          {bills.length} {bills.length === 1 ? "conta" : "contas"}
        </h4>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors">
          <Plus className="h-3.5 w-3.5" /> Nova conta
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <p className="text-zinc-600 text-sm">Carregando...</p>
        </div>
      ) : bills.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 text-center">
          <p className="text-zinc-500 text-sm">Nenhuma conta para este mês.</p>
          <button onClick={() => setShowForm(true)} className="text-xs text-emerald-500 mt-2 hover:underline">Adicionar conta</button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {bills.map((bill) => (
            <BillRow
              key={bill.id}
              bill={bill}
              month={month}
              year={year}
              accounts={accounts}
              cardTotal={bill.card_id ? (cardTotals[bill.card_id] ?? 0) : 0}
              categories={categories}
              onRefresh={() => load(month, year)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <BillForm
          cards={cards}
          categories={categories}
          onClose={() => setShowForm(false)}
          onSave={() => load(month, year)}
        />
      )}
    </div>
  );
}
