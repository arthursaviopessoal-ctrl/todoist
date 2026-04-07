"use client";

import { useState, useTransition } from "react";
import { Plus, Landmark, Trash2, X, Check, ArrowDownLeft, ArrowUpRight, ChevronRight, TrendingUp, Pencil } from "lucide-react";
import {
  getBankTransactions,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
  createBankTransaction,
  deleteBankTransaction,
} from "@/lib/actions/financas-actions";
import type { BankAccount, BankTransaction } from "@/types/database";

const ACCOUNT_COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#ef4444",
  "#8b5cf6", "#f97316", "#ec4899", "#06b6d4",
];

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// ─── Account Form ─────────────────────────────────────────────────────────────

function AccountForm({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: "",
    bank_name: "",
    checking_balance: "",
    investment_balance: "",
    color: ACCOUNT_COLORS[1],
  });

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createBankAccount({
        name: form.name,
        bank_name: form.bank_name,
        checking_balance: parseFloat(form.checking_balance) || 0,
        investment_balance: parseFloat(form.investment_balance) || 0,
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
          <h3 className="text-base font-semibold text-zinc-100">Nova conta bancária</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Nome da conta</label>
              <input required value={form.name} onChange={(e) => set("name", e.target.value)}
                placeholder="Ex: Conta corrente"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Banco</label>
              <input required value={form.bank_name} onChange={(e) => set("bank_name", e.target.value)}
                placeholder="Ex: Nubank, Inter..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Saldo em conta (R$)</label>
              <input type="number" step="0.01" value={form.checking_balance} onChange={(e) => set("checking_balance", e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Investimentos (R$)</label>
              <input type="number" step="0.01" value={form.investment_balance} onChange={(e) => set("investment_balance", e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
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
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Account Edit Form ────────────────────────────────────────────────────────

function AccountEditForm({
  account,
  onClose,
  onSave,
}: {
  account: BankAccount;
  onClose: () => void;
  onSave: () => void;
}) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: account.name,
    bank_name: account.bank_name,
    checking_balance: String(account.checking_balance),
    investment_balance: String(account.investment_balance),
    color: account.color,
  });

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await updateBankAccount(account.id, {
        name: form.name,
        bank_name: form.bank_name,
        checking_balance: parseFloat(form.checking_balance) || 0,
        investment_balance: parseFloat(form.investment_balance) || 0,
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
          <h3 className="text-base font-semibold text-zinc-100">Editar conta bancária</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Nome da conta</label>
              <input required value={form.name} onChange={(e) => set("name", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Banco</label>
              <input required value={form.bank_name} onChange={(e) => set("bank_name", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Saldo em conta (R$)</label>
              <input type="number" step="0.01" value={form.checking_balance} onChange={(e) => set("checking_balance", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Investimentos (R$)</label>
              <input type="number" step="0.01" value={form.investment_balance} onChange={(e) => set("investment_balance", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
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
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Transaction Form ─────────────────────────────────────────────────────────

function TransactionForm({ accountId, onClose, onSave }: { accountId: string; onClose: () => void; onSave: () => void }) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState({
    type: "in" as "in" | "out",
    amount: "",
    description: "",
    date: new Date().toISOString().slice(0, 10),
  });

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createBankTransaction({
        account_id: accountId,
        type: form.type,
        amount: parseFloat(form.amount),
        description: form.description,
        date: form.date,
      });
      onSave();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">Nova movimentação</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex rounded-lg border border-zinc-700 overflow-hidden">
            <button type="button" onClick={() => setForm((f) => ({ ...f, type: "in" }))}
              className={["flex-1 py-2 text-sm font-medium transition-colors", form.type === "in" ? "bg-emerald-600/30 text-emerald-400" : "text-zinc-500 hover:text-zinc-300"].join(" ")}>
              Entrada
            </button>
            <button type="button" onClick={() => setForm((f) => ({ ...f, type: "out" }))}
              className={["flex-1 py-2 text-sm font-medium transition-colors", form.type === "out" ? "bg-red-600/30 text-red-400" : "text-zinc-500 hover:text-zinc-300"].join(" ")}>
              Saída
            </button>
          </div>
          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Descrição</label>
            <input required value={form.description} onChange={(e) => set("description", e.target.value)}
              placeholder="Ex: Salário, Aluguel..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
              <input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => set("amount", e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Data</label>
              <input required type="date" value={form.date} onChange={(e) => set("date", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Adicionar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Account Detail ───────────────────────────────────────────────────────────

function AccountDetail({
  account,
  onBack,
  onRefresh,
}: {
  account: BankAccount;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [, startTransition] = useTransition();

  function loadTransactions() {
    startTransition(async () => {
      const data = await getBankTransactions(account.id);
      setTransactions(data);
      setLoaded(true);
    });
  }

  if (!loaded && !showForm) loadTransactions();

  function handleDelete(tx: BankTransaction) {
    startTransition(async () => {
      await deleteBankTransaction(tx.id, tx.account_id, tx.type, Number(tx.amount));
      loadTransactions();
      onRefresh();
    });
  }

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-300 mb-4 transition-colors">
        ← Voltar
      </button>

      <div className="rounded-2xl border p-5 mb-6" style={{ borderColor: account.color + "50", backgroundColor: account.color + "08" }}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="font-semibold text-zinc-100">{account.name}</h3>
            <p className="text-xs text-zinc-500 mt-0.5">{account.bank_name}</p>
          </div>
          <button
            onClick={() => setShowEditForm(true)}
            className="text-zinc-600 hover:text-zinc-300 transition-colors p-1">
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

      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium text-zinc-300">Movimentações recentes</h4>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-600/30 transition-colors">
          <Plus className="h-3.5 w-3.5" /> Nova movimentação
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 text-center">
          <p className="text-zinc-500 text-sm">Nenhuma movimentação registrada.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {transactions.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {showForm && (
        <TransactionForm
          accountId={account.id}
          onClose={() => setShowForm(false)}
          onSave={() => { loadTransactions(); onRefresh(); }}
        />
      )}

      {showEditForm && (
        <AccountEditForm
          account={account}
          onClose={() => setShowEditForm(false)}
          onSave={onRefresh}
        />
      )}
    </div>
  );
}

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

// ─── Main Tab ─────────────────────────────────────────────────────────────────

export function ContasTab({ accounts: initialAccounts }: { accounts: BankAccount[] }) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [selectedAccount, setSelectedAccount] = useState<BankAccount | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showInvestments, setShowInvestments] = useState(false);
  const [, startTransition] = useTransition();

  const totalChecking = accounts.reduce((s, a) => s + Number(a.checking_balance), 0);
  const totalInvestment = accounts.reduce((s, a) => s + Number(a.investment_balance), 0);
  const totalDisplay = showInvestments ? totalChecking + totalInvestment : totalChecking;

  function refreshAccounts() {
    startTransition(async () => {
      const { getBankAccounts } = await import("@/lib/actions/financas-actions");
      const data = await getBankAccounts();
      setAccounts(data);
      if (selectedAccount) {
        const updated = data.find((a) => a.id === selectedAccount.id);
        if (updated) setSelectedAccount(updated);
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteBankAccount(id);
      refreshAccounts();
    });
  }

  if (selectedAccount) {
    return (
      <AccountDetail
        account={selectedAccount}
        onBack={() => setSelectedAccount(null)}
        onRefresh={refreshAccounts}
      />
    );
  }

  return (
    <div>
      {/* Total balance card */}
      <div className="rounded-2xl border border-zinc-700 bg-zinc-800/40 p-5 mb-6">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm text-zinc-400">Saldo total em caixa</p>
          <button
            onClick={() => setShowInvestments((v) => !v)}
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
          <p className="text-xs text-zinc-600 mt-1">
            {fmt(totalChecking)} em conta + {fmt(totalInvestment)} em investimentos
          </p>
        )}
      </div>

      {/* Account list */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            onSelect={() => setSelectedAccount(account)}
            onDelete={() => handleDelete(account.id)}
          />
        ))}
        <button
          onClick={() => setShowForm(true)}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 p-6 text-zinc-600 hover:border-zinc-500 hover:text-zinc-400 transition-colors min-h-[120px]">
          <Plus className="h-6 w-6" />
          <span className="text-sm">Nova conta</span>
        </button>
      </div>

      {showForm && <AccountForm onClose={() => setShowForm(false)} onSave={refreshAccounts} />}
    </div>
  );
}

function AccountCard({
  account,
  onSelect,
  onDelete,
}: {
  account: BankAccount;
  onSelect: () => void;
  onDelete: () => void;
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

      {confirm ? (
        <div className="absolute bottom-3 right-3 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button onClick={onDelete} className="text-red-400 hover:text-red-300 p-1"><Check className="h-4 w-4" /></button>
          <button onClick={() => setConfirm(false)} className="text-zinc-500 p-1"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <button
          onClick={(e) => { e.stopPropagation(); setConfirm(true); }}
          className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all p-1">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
