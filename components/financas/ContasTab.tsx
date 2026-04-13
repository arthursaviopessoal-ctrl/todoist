"use client";

import { useState, useEffect, useTransition } from "react";
import {
  Plus, Landmark, Trash2, X, Check, ArrowDownLeft, ArrowUpRight,
  ChevronRight, TrendingUp, Pencil, ArrowLeftRight, RefreshCw,
} from "lucide-react";
import {
  getBankTransactions,
  getBankAccounts,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
  createBankTransaction,
  deleteBankTransaction,
  transferBalance,
  transferBetweenAccounts,
  getRecurringTransactions,
  createRecurringTransaction,
  deleteRecurringTransaction,
  processRecurringTransactions,
  getAllCategories,
} from "@/lib/actions/financas-actions";
import type { RecurringBankTransaction, UserCategory } from "@/lib/actions/financas-actions";
import { RECURRENCE_LABELS } from "@/lib/financas-constants";
import type { BankAccount, BankTransaction } from "@/types/database";
import { CurrencyInput } from "@/components/ui/CurrencyInput";

const ACCOUNT_COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#ef4444",
  "#8b5cf6", "#f97316", "#ec4899", "#06b6d4",
];

function fmt(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// ─── Shared form fields ───────────────────────────────────────────────────────

const INPUT_CLS = "w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500";

function AccountFields({
  form,
  set,
  setMoney,
}: {
  form: { name: string; bank_name: string; checking_balance: number | ""; investment_balance: number | ""; color: string };
  set: (k: string, v: string) => void;
  setMoney: (k: "checking_balance" | "investment_balance", v: number | "") => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-zinc-400 mb-1 block">Nome da conta</label>
          <input required value={form.name} onChange={(e) => set("name", e.target.value)}
            placeholder="Ex: Conta corrente" className={INPUT_CLS} />
        </div>
        <div>
          <label className="text-xs text-zinc-400 mb-1 block">Banco</label>
          <input required value={form.bank_name} onChange={(e) => set("bank_name", e.target.value)}
            placeholder="Ex: Nubank, Inter..." className={INPUT_CLS} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-zinc-400 mb-1 block">Saldo corrente (R$)</label>
          <CurrencyInput value={form.checking_balance}
            onChange={(v) => setMoney("checking_balance", v)} className={INPUT_CLS} />
        </div>
        <div>
          <label className="text-xs text-zinc-400 mb-1 block">Investimentos (R$)</label>
          <CurrencyInput value={form.investment_balance}
            onChange={(v) => setMoney("investment_balance", v)} className={INPUT_CLS} />
        </div>
      </div>
      <div>
        <label className="text-xs text-zinc-400 mb-1 block">Cor</label>
        <div className="flex gap-2 flex-wrap">
          {ACCOUNT_COLORS.map((c) => (
            <button key={c} type="button" onClick={() => set("color", c)}
              className="h-7 w-7 rounded-full border-2 transition-all"
              style={{ backgroundColor: c, borderColor: form.color === c ? "#fff" : "transparent" }} />
          ))}
        </div>
      </div>
    </>
  );
}

// ─── Create Account Modal ─────────────────────────────────────────────────────

function AccountCreateModal({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState<{ name: string; bank_name: string; checking_balance: number | ""; investment_balance: number | ""; color: string }>(
    { name: "", bank_name: "", checking_balance: "", investment_balance: "", color: ACCOUNT_COLORS[1] }
  );
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setMoney = (k: "checking_balance" | "investment_balance", v: number | "") => setForm((f) => ({ ...f, [k]: v }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createBankAccount({
        name: form.name, bank_name: form.bank_name,
        checking_balance: form.checking_balance === "" ? 0 : form.checking_balance,
        investment_balance: form.investment_balance === "" ? 0 : form.investment_balance,
        color: form.color,
      });
      onSave(); onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Nova conta bancária</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <AccountFields form={form} set={set} setMoney={setMoney} />
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Edit Account Modal ───────────────────────────────────────────────────────

function AccountEditModal({
  account, onClose, onSave,
}: { account: BankAccount; onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState<{ name: string; bank_name: string; checking_balance: number | ""; investment_balance: number | ""; color: string }>({
    name: account.name,
    bank_name: account.bank_name,
    checking_balance: Number(account.checking_balance),
    investment_balance: Number(account.investment_balance),
    color: account.color,
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setMoney = (k: "checking_balance" | "investment_balance", v: number | "") => setForm((f) => ({ ...f, [k]: v }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await updateBankAccount(account.id, {
        name: form.name, bank_name: form.bank_name,
        checking_balance: form.checking_balance === "" ? 0 : form.checking_balance,
        investment_balance: form.investment_balance === "" ? 0 : form.investment_balance,
        color: form.color,
      });
      onSave(); onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Editar conta</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <AccountFields form={form} set={set} setMoney={setMoney} />
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Transaction Modal (entrada / saída / transferência interna) ───────────────

type TxMode = "in" | "out" | "to_investment" | "from_investment" | "transfer";

function TransactionModal({
  account, allAccounts, onClose, onSave,
}: { account: BankAccount; allAccounts: BankAccount[]; onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [mode, setMode] = useState<TxMode>("out");
  const [amount, setAmount] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrence, setRecurrence] = useState<RecurringBankTransaction["recurrence"]>("monthly");
  const [dayOfMonth, setDayOfMonth] = useState(String(new Date().getDate()));
  const [category, setCategory] = useState("sem_categoria");
  const [categories, setCategories] = useState<UserCategory[]>([]);
  const [toAccountId, setToAccountId] = useState(
    allAccounts.find((a) => a.id !== account.id)?.id ?? ""
  );
  const [error, setError] = useState("");

  useEffect(() => { getAllCategories().then(setCategories); }, []);

  const otherAccounts = allAccounts.filter((a) => a.id !== account.id);

  const MODES: { id: TxMode; label: string; color: string }[] = [
    { id: "in",              label: "Entrada",         color: "text-emerald-400 bg-emerald-600/20" },
    { id: "out",             label: "Saída / Pix",     color: "text-red-400 bg-red-600/20" },
    { id: "to_investment",   label: "→ Investimento",  color: "text-amber-400 bg-amber-600/20" },
    { id: "from_investment", label: "← Resgatar",      color: "text-blue-400 bg-blue-600/20" },
    ...(otherAccounts.length > 0 ? [{ id: "transfer" as TxMode, label: "↔ Outro banco", color: "text-violet-400 bg-violet-600/20" }] : []),
  ];

  const isInvestmentTransfer = mode === "to_investment" || mode === "from_investment";
  const isBankTransfer = mode === "transfer";
  const isTransfer = isInvestmentTransfer || isBankTransfer;
  const canRecur = mode === "in" || mode === "out";

  function handleModeChange(m: TxMode) {
    setMode(m);
    if (m === "to_investment" || m === "from_investment") setIsRecurring(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const val = amount === "" ? 0 : amount;
    if (!val || val <= 0) return;

    startTransition(async () => {
      if (isBankTransfer) {
        if (!toAccountId) { setError("Selecione a conta de destino"); return; }
        const res = await transferBetweenAccounts(account.id, toAccountId, val, description, date);
        if ("error" in res && res.error) { setError(res.error); return; }
      } else if (isInvestmentTransfer) {
        const res = await transferBalance(account.id, val, mode as "to_investment" | "from_investment");
        if ("error" in res && res.error) { setError(res.error); return; }
      } else if (isRecurring && canRecur) {
        const day = parseInt(dayOfMonth) || 1;
        await createRecurringTransaction({
          account_id: account.id,
          type: mode as "in" | "out",
          amount: val,
          description: description || (mode === "in" ? "Entrada recorrente" : "Saída recorrente"),
          day_of_month: Math.min(Math.max(day, 1), 31),
          recurrence,
        });
      } else {
        await createBankTransaction({
          account_id: account.id,
          type: mode as "in" | "out",
          amount: val,
          description: description || (mode === "in" ? "Entrada" : "Saída"),
          date,
          category: mode === "out" ? category : "outro",
        });
      }
      onSave(); onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Nova movimentação</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>

        {/* Mode tabs */}
        <div className="grid grid-cols-2 gap-1.5 mb-4">
          {MODES.map((m) => (
            <button key={m.id} type="button" onClick={() => handleModeChange(m.id)}
              className={["rounded-lg px-3 py-2 text-xs font-medium transition-colors border",
                mode === m.id
                  ? `${m.color} border-transparent`
                  : "border-zinc-700 text-zinc-500 hover:text-zinc-300"].join(" ")}>
              {m.label}
            </button>
          ))}
        </div>

        {/* Saldos */}
        <div className="rounded-lg bg-zinc-800/50 px-3 py-2 mb-4 text-xs text-zinc-500 flex justify-between">
          <span>Corrente: <span className="text-zinc-300">{fmt(Number(account.checking_balance))}</span></span>
          <span>Investido: <span className="text-amber-400">{fmt(Number(account.investment_balance))}</span></span>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {isInvestmentTransfer && (
            <div className="flex items-center justify-center gap-3 py-1">
              <span className="text-xs text-zinc-400">{mode === "to_investment" ? "Corrente" : "Investimentos"}</span>
              <ArrowLeftRight className="h-4 w-4 text-zinc-600" />
              <span className="text-xs text-zinc-400">{mode === "to_investment" ? "Investimentos" : "Corrente"}</span>
            </div>
          )}

          {isBankTransfer && (
            <>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Conta de destino</label>
                <select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                  {otherAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} — {a.bank_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Descrição (opcional)</label>
                <input value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Transferência Nubank → Inter"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Data</label>
                  <input required type="date" value={date} onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
                  <CurrencyInput value={amount} onChange={setAmount} required className={INPUT_CLS} />
                </div>
              </div>
              <p className="text-xs text-zinc-600">O saldo total não é alterado — apenas movido entre contas.</p>
            </>
          )}

          {!isTransfer && (
            <>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">Descrição</label>
                <input value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder={mode === "in" ? "Ex: Cliente X, Freela, Salário..." : "Ex: Mercado, Aluguel, Pix..."}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
              </div>

              {mode === "out" && !isRecurring && categories.length > 0 && (
                <div>
                  <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                    {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                </div>
              )}

              {/* Recurring toggle */}
              {canRecur && (
                <button
                  type="button"
                  onClick={() => setIsRecurring((v) => !v)}
                  className={["flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                    isRecurring
                      ? "border-emerald-700/60 bg-emerald-600/15 text-emerald-400"
                      : "border-zinc-700 text-zinc-500 hover:text-zinc-300"].join(" ")}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  {isRecurring ? "Recorrente (cadastrar agenda)" : "Tornar recorrente"}
                </button>
              )}

              {isRecurring ? (
                /* Recurring fields */
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Dia do mês</label>
                    <input type="number" min="1" max="31" value={dayOfMonth}
                      onChange={(e) => setDayOfMonth(e.target.value)}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Frequência</label>
                    <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as RecurringBankTransaction["recurrence"])}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                      {Object.entries(RECURRENCE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                /* One-off date */
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Data</label>
                    <input required type="date" value={date} onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
                    <CurrencyInput value={amount} onChange={setAmount} required
                      className={INPUT_CLS} />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Valor para transferência de investimento ou recorrente */}
          {(isInvestmentTransfer || isRecurring) && (
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
              <CurrencyInput value={amount} onChange={setAmount} required autoFocus className={INPUT_CLS} />
            </div>
          )}

          {isRecurring && (
            <p className="text-xs text-zinc-600">
              Isso cadastra a agenda de recorrência. Para registrar movimentações avulsas use o botão "Registrar" na lista abaixo.
            </p>
          )}

          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500">
              {isRecurring ? "Cadastrar agenda" : "Confirmar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Recurring Row ────────────────────────────────────────────────────────────

function RecurringRow({
  item,
  onDelete,
}: {
  item: RecurringBankTransaction;
  onDelete: (id: string) => void;
}) {
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="group flex items-center gap-3 rounded-xl border border-zinc-800/60 bg-zinc-800/20 px-4 py-3">
      <div className={["flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full",
        item.type === "in" ? "bg-emerald-950 text-emerald-400" : "bg-red-950 text-red-400"].join(" ")}>
        <RefreshCw className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-100 truncate">{item.description}</p>
        <p className="text-xs text-zinc-600 mt-0.5">
          Dia {item.day_of_month} · {RECURRENCE_LABELS[item.recurrence]}
        </p>
      </div>
      <span className={["text-sm font-semibold flex-shrink-0",
        item.type === "in" ? "text-emerald-400" : "text-red-400"].join(" ")}>
        {item.type === "in" ? "+" : "-"}{fmt(Number(item.amount))}
      </span>
      {confirm ? (
        <div className="flex items-center gap-1">
          <button onClick={() => onDelete(item.id)} className="text-red-400 hover:text-red-300 p-1"><Check className="h-4 w-4" /></button>
          <button onClick={() => setConfirm(false)} className="text-zinc-500 p-1"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)}
          className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all p-1">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// ─── Transaction Row ──────────────────────────────────────────────────────────

function TransactionRow({ tx, onDelete }: { tx: BankTransaction; onDelete: (tx: BankTransaction) => void }) {
  const [confirm, setConfirm] = useState(false);
  const dateStr = new Date(tx.date + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });

  return (
    <div className="group flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
      <div className={["flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full",
        tx.type === "in" ? "bg-emerald-950 text-emerald-400" : "bg-red-950 text-red-400"].join(" ")}>
        {tx.type === "in" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-100 truncate">{tx.description}</p>
        <p className="text-xs text-zinc-600 mt-0.5">{dateStr}</p>
      </div>
      <span className={["text-sm font-semibold flex-shrink-0",
        tx.type === "in" ? "text-emerald-400" : "text-red-400"].join(" ")}>
        {tx.type === "in" ? "+" : "-"}{fmt(Number(tx.amount))}
      </span>
      {confirm ? (
        <div className="flex items-center gap-1">
          <button onClick={() => onDelete(tx)} className="text-red-400 hover:text-red-300 p-1"><Check className="h-4 w-4" /></button>
          <button onClick={() => setConfirm(false)} className="text-zinc-500 p-1"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)}
          className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all p-1">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// ─── Account Detail ───────────────────────────────────────────────────────────

function AccountDetail({
  account,
  allAccounts,
  onBack,
  onRefresh,
}: {
  account: BankAccount;
  allAccounts: BankAccount[];
  onBack: () => void;
  onRefresh: () => void;
}) {
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [recurring, setRecurring] = useState<RecurringBankTransaction[]>([]);
  const [showTxModal, setShowTxModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [, startTransition] = useTransition();

  function loadData() {
    startTransition(async () => {
      const [txns, recs] = await Promise.all([
        getBankTransactions(account.id),
        getRecurringTransactions(account.id),
      ]);
      setTransactions(txns);
      setRecurring(recs);
    });
  }

  useEffect(() => {
    // Process any recurring transactions due today, then refresh
    startTransition(async () => {
      const processed = await processRecurringTransactions(account.id);
      if (processed > 0) {
        onRefresh(); // update account balance in parent
      }
      const [txns, recs] = await Promise.all([
        getBankTransactions(account.id),
        getRecurringTransactions(account.id),
      ]);
      setTransactions(txns);
      setRecurring(recs);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.id]);

  function handleDeleteTx(tx: BankTransaction) {
    startTransition(async () => {
      await deleteBankTransaction(tx.id, tx.account_id, tx.type, Number(tx.amount));
      const [txns, recs] = await Promise.all([
        getBankTransactions(account.id),
        getRecurringTransactions(account.id),
      ]);
      setTransactions(txns);
      setRecurring(recs);
      onRefresh();
    });
  }

  function handleDeleteRecurring(id: string) {
    startTransition(async () => {
      await deleteRecurringTransaction(id);
      const recs = await getRecurringTransactions(account.id);
      setRecurring(recs);
    });
  }

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-300 mb-4 transition-colors">
        ← Voltar
      </button>

      {/* Account card */}
      <div className="rounded-2xl border p-5 mb-6" style={{ borderColor: account.color + "50", backgroundColor: account.color + "08" }}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="font-semibold text-zinc-100">{account.name}</h3>
            <p className="text-xs text-zinc-500 mt-0.5">{account.bank_name}</p>
          </div>
          <button onClick={() => setShowEditModal(true)}
            className="text-zinc-600 hover:text-zinc-300 transition-colors p-1" title="Editar conta">
            <Pencil className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-zinc-800/60 px-4 py-3">
            <p className="text-xs text-zinc-500 mb-1">Conta corrente</p>
            <p className="text-lg font-semibold" style={{ color: account.color }}>{fmt(Number(account.checking_balance))}</p>
          </div>
          <div className="rounded-xl bg-zinc-800/60 px-4 py-3">
            <p className="text-xs text-zinc-500 mb-1 flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Investimentos</p>
            <p className="text-lg font-semibold text-amber-400">{fmt(Number(account.investment_balance))}</p>
          </div>
        </div>
      </div>

      {/* Recurring entries */}
      {recurring.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-medium text-zinc-400 mb-2 flex items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 text-emerald-500" /> Entradas e saídas recorrentes
          </h4>
          <div className="flex flex-col gap-2">
            {recurring.map((r) => (
              <RecurringRow key={r.id} item={r} onDelete={handleDeleteRecurring} />
            ))}
          </div>
        </div>
      )}

      {/* Transactions */}
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium text-zinc-300">Movimentações</h4>
        <button onClick={() => setShowTxModal(true)}
          className="flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors">
          <Plus className="h-3.5 w-3.5" /> Nova movimentação
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-32 text-center">
          <p className="text-zinc-600 text-sm">Nenhuma movimentação registrada.</p>
          <p className="text-zinc-700 text-xs mt-1">Transferências para investimentos não aparecem aqui.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {transactions.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} onDelete={handleDeleteTx} />
          ))}
        </div>
      )}

      {showTxModal && (
        <TransactionModal account={account} allAccounts={allAccounts} onClose={() => setShowTxModal(false)} onSave={async () => {
          const [txns, recs] = await Promise.all([
            getBankTransactions(account.id),
            getRecurringTransactions(account.id),
          ]);
          setTransactions(txns);
          setRecurring(recs);
          onRefresh();
        }} />
      )}
      {showEditModal && (
        <AccountEditModal account={account} onClose={() => setShowEditModal(false)} onSave={onRefresh} />
      )}
    </div>
  );
}

// ─── Account Card ─────────────────────────────────────────────────────────────

function AccountCard({
  account, onSelect, onEdit, onDelete,
}: {
  account: BankAccount;
  onSelect: () => void;
  onEdit: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  const [confirm, setConfirm] = useState(false);

  return (
    <div
      className="relative group rounded-2xl border p-5 cursor-pointer hover:opacity-90 transition-opacity"
      style={{ borderColor: account.color + "50", backgroundColor: account.color + "08" }}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Landmark className="h-5 w-5" style={{ color: account.color }} />
          <div>
            <p className="font-medium text-zinc-100 text-sm">{account.name}</p>
            <p className="text-xs text-zinc-500">{account.bank_name}</p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-zinc-600" />
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-zinc-500">Conta corrente</span>
          <span className="font-medium" style={{ color: account.color }}>{fmt(Number(account.checking_balance))}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-zinc-600">Investimentos</span>
          <span className="text-amber-400/70">{fmt(Number(account.investment_balance))}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
        <button onClick={onEdit} className="text-zinc-600 hover:text-zinc-300 p-1" title="Editar">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        {confirm ? (
          <>
            <button onClick={(e) => onDelete(e)} className="text-red-400 hover:text-red-300 p-1"><Check className="h-3.5 w-3.5" /></button>
            <button onClick={() => setConfirm(false)} className="text-zinc-500 p-1"><X className="h-3.5 w-3.5" /></button>
          </>
        ) : (
          <button onClick={() => setConfirm(true)} className="text-zinc-600 hover:text-red-400 p-1">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main Tab ─────────────────────────────────────────────────────────────────

export function ContasTab({ accounts: initialAccounts }: { accounts: BankAccount[] }) {
  const [accounts, setAccounts] = useState<BankAccount[]>(initialAccounts);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showInvestments, setShowInvestments] = useState(false);
  const [, startTransition] = useTransition();

  const selectedAccount = accounts.find((a) => a.id === selectedId) ?? null;

  function refresh() {
    startTransition(async () => {
      const data = await getBankAccounts();
      setAccounts(data);
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteBankAccount(id);
      setSelectedId(null);
      refresh();
    });
  }

  const totalChecking = accounts.reduce((s, a) => s + Number(a.checking_balance), 0);
  const totalInvestment = accounts.reduce((s, a) => s + Number(a.investment_balance), 0);
  const totalDisplay = showInvestments ? totalChecking + totalInvestment : totalChecking;

  if (selectedAccount) {
    return (
      <AccountDetail
        account={selectedAccount}
        allAccounts={accounts}
        onBack={() => setSelectedId(null)}
        onRefresh={refresh}
      />
    );
  }

  return (
    <div>
      {/* Total balance */}
      <div className="rounded-2xl border border-zinc-700 bg-zinc-800/40 p-5 mb-6">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm text-zinc-400">Saldo total em caixa</p>
          <button onClick={() => setShowInvestments((v) => !v)}
            className={["flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors",
              showInvestments
                ? "border-amber-600/50 bg-amber-600/20 text-amber-400"
                : "border-zinc-700 text-zinc-500 hover:text-zinc-300"].join(" ")}>
            <TrendingUp className="h-3 w-3" />
            {showInvestments ? "Com investimentos" : "Incluir investimentos"}
          </button>
        </div>
        <p className="text-3xl font-bold text-zinc-100">{fmt(totalDisplay)}</p>
        {showInvestments && (
          <p className="text-xs text-zinc-600 mt-1">{fmt(totalChecking)} em conta + {fmt(totalInvestment)} em investimentos</p>
        )}
      </div>

      {/* Account grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            onSelect={() => setSelectedId(account.id)}
            onEdit={(e) => { e.stopPropagation(); setEditingAccount(account); }}
            onDelete={(e) => { e.stopPropagation(); handleDelete(account.id); }}
          />
        ))}
        <button onClick={() => setShowCreate(true)}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 p-6 text-zinc-600 hover:border-zinc-500 hover:text-zinc-400 transition-colors min-h-[120px]">
          <Plus className="h-6 w-6" />
          <span className="text-sm">Nova conta</span>
        </button>
      </div>

      {showCreate && (
        <AccountCreateModal onClose={() => setShowCreate(false)} onSave={refresh} />
      )}
      {editingAccount && (
        <AccountEditModal
          account={editingAccount}
          onClose={() => setEditingAccount(null)}
          onSave={() => { setEditingAccount(null); refresh(); }}
        />
      )}
    </div>
  );
}
