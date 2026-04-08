"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import { ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { getDailyData, getBankAccounts, createBankTransaction, getAllCategories } from "@/lib/actions/financas-actions";
import type { DailyRow, DailyEntryItem, UserCategory } from "@/lib/actions/financas-actions";
import type { BankAccount } from "@/types/database";
import { CurrencyInput } from "@/components/ui/CurrencyInput";

const MONTHS_PER_PAGE = 3;

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtShort(value: number) {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function balanceColor(balance: number): string {
  if (balance < 1000) return "bg-red-900/50";
  if (balance < 1500) return "bg-yellow-900/40";
  if (balance < 2000) return "bg-emerald-900/30";
  return "bg-emerald-800/40";
}

function balanceTextColor(balance: number): string {
  if (balance < 1000) return "text-red-300";
  if (balance < 1500) return "text-yellow-300";
  if (balance < 2000) return "text-emerald-300";
  return "text-emerald-400 font-semibold";
}

/** Advance (startMonth, startYear) by delta months */
function shiftMonths(month: number, year: number, delta: number): { month: number; year: number } {
  let m = month - 1 + delta; // 0-indexed
  let y = year + Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return { month: m + 1, year: y };
}

function monthLabel(month: number, year: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

// ─── Quick Transaction Modal ──────────────────────────────────────────────────

function QuickTransactionModal({
  date,
  accounts,
  onClose,
  onSave,
}: {
  date: string;
  accounts: BankAccount[];
  onClose: () => void;
  onSave: () => void;
}) {
  const [, startTransition] = useTransition();
  const [form, setForm] = useState<{
    type: "in" | "out"; account_id: string; amount: number | ""; description: string; date: string; category: string;
  }>({
    type: "out",
    account_id: accounts[0]?.id ?? "",
    amount: "",
    description: "",
    date,
    category: "outro",
  });
  const [categories, setCategories] = useState<UserCategory[]>([]);
  useEffect(() => { getAllCategories().then(setCategories); }, []);

  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.account_id || form.amount === "" || !form.description) return;
    startTransition(async () => {
      await createBankTransaction({
        account_id: form.account_id,
        type: form.type,
        amount: form.amount as number,
        description: form.description,
        date: form.date,
        category: form.type === "out" ? form.category : "outro",
      });
      onSave();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-zinc-100">
            Registrar movimentação
            <span className="ml-2 text-xs text-zinc-500 font-normal">
              {new Date(date + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
            </span>
          </h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Type toggle */}
          <div className="flex rounded-lg border border-zinc-700 overflow-hidden">
            {(["out", "in"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setForm((f) => ({ ...f, type: t }))}
                className={["flex-1 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-1.5",
                  form.type === t
                    ? t === "in" ? "bg-emerald-600/30 text-emerald-400" : "bg-red-600/30 text-red-400"
                    : "text-zinc-500 hover:text-zinc-300"].join(" ")}>
                {t === "in" ? <><ArrowDownLeft className="h-3.5 w-3.5" /> Entrada</> : <><ArrowUpRight className="h-3.5 w-3.5" /> Saída</>}
              </button>
            ))}
          </div>

          {/* Account */}
          {accounts.length > 1 && (
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Conta</label>
              <select value={form.account_id} onChange={(e) => set("account_id", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} — {a.bank_name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs text-zinc-400 mb-1 block">Descrição</label>
            <input required value={form.description} onChange={(e) => set("description", e.target.value)}
              placeholder="Ex: Mercado, Salário..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500" />
          </div>

          {form.type === "out" && categories.length > 0 && (
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Categoria</label>
              <select value={form.category} onChange={(e) => set("category", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500">
                {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Valor (R$)</label>
              <CurrencyInput value={form.amount}
                onChange={(v) => setForm((f) => ({ ...f, amount: v }))} required
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
            </div>
            <div>
              <label className="text-xs text-zinc-400 mb-1 block">Data</label>
              <input required type="date" value={form.date} onChange={(e) => set("date", e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500" />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">Registrar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Item List (hover popover) ────────────────────────────────────────────────

function ItemList({ items, type }: { items: DailyEntryItem[]; type: "in" | "out" }) {
  if (items.length === 0) return <span className="text-zinc-700">—</span>;

  const color = type === "in" ? "text-emerald-400" : "text-red-400";
  const total = items.reduce((s, i) => s + i.amount, 0);

  return (
    <div className="group/cell relative">
      <span className={`${color} cursor-default`}>{fmtShort(total)}</span>
      {/* Hover popover */}
      <div className="absolute z-10 hidden group-hover/cell:block bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 rounded-xl border border-zinc-700 bg-zinc-800 shadow-2xl p-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-center justify-between gap-2 py-1 text-xs">
            <span className={["flex-1 truncate", item.isPending ? "text-zinc-500 italic" : "text-zinc-300"].join(" ")}>
              {item.description}{item.isPending ? " *" : ""}
            </span>
            <span className={item.isPending ? "text-zinc-500" : color}>{fmtShort(item.amount)}</span>
          </div>
        ))}
        {items.some((i) => i.isPending) && (
          <p className="text-xs text-zinc-600 mt-1 pt-1 border-t border-zinc-700">* previsto</p>
        )}
        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-zinc-700" />
      </div>
    </div>
  );
}


// ─── Month Table ──────────────────────────────────────────────────────────────

function MonthTable({
  month,
  year,
  rows,
  todayRow,
  onAddTransaction,
}: {
  month: number;
  year: number;
  rows: DailyRow[];
  todayRow?: DailyRow;
  onAddTransaction: (date: string) => void;
}) {
  const label = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const totalEntries = rows.reduce((s, r) => s + r.totalEntries, 0);
  const totalExits = rows.reduce((s, r) => s + r.totalExits, 0);

  return (
    <div className="flex flex-col gap-2">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-1.5">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2">
          <p className="text-[10px] text-zinc-500 mb-0.5">Entradas</p>
          <p className="text-sm font-semibold text-emerald-400">{fmt(totalEntries)}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2">
          <p className="text-[10px] text-zinc-500 mb-0.5">Saídas</p>
          <p className="text-sm font-semibold text-red-400">{fmt(totalExits)}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2">
          <p className="text-[10px] text-zinc-500 mb-0.5">Diário hoje</p>
          <p className="text-sm font-semibold text-zinc-200">
            {todayRow?.dailyRate != null ? fmt(todayRow.dailyRate) : "—"}
          </p>
        </div>
      </div>

    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 overflow-hidden flex flex-col">
      {/* Month header */}
      <div className="border-b border-zinc-700 bg-zinc-800/60 px-3 py-2">
        <span className="text-xs font-semibold text-zinc-300 capitalize tracking-wide">{label}</span>
      </div>
      <table className="w-full">
        <thead>
          <tr className="border-b border-zinc-800 bg-zinc-900">
            <th className="py-2 px-2 text-xs font-medium text-zinc-500 text-center">Dia</th>
            <th className="py-2 px-2 text-xs font-medium text-zinc-500 text-right">Entrada</th>
            <th className="py-2 px-2 text-xs font-medium text-zinc-500 text-right">Saída</th>
            <th className="py-2 px-2 text-xs font-medium text-zinc-500 text-right">Saldo</th>
            <th className="w-6" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <MonthTableRow key={row.date} row={row} onAddTransaction={onAddTransaction} />
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
}

function MonthTableRow({ row, onAddTransaction }: { row: DailyRow; onAddTransaction: (date: string) => void }) {
  const weekday = new Date(row.date + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "short" });
  const isWeekend = [0, 6].includes(new Date(row.date + "T00:00:00").getDay());
  const bgColor = balanceColor(row.balance);
  const textColor = balanceTextColor(row.balance);

  return (
    <tr
      className={[
        "group border-b border-zinc-800/40 transition-colors hover:brightness-110",
        bgColor,
        row.isToday ? "ring-1 ring-inset ring-emerald-500/60" : "",
      ].join(" ")}
    >
      {/* Day */}
      <td className="py-1.5 px-2 text-center w-10">
        <div className={["text-xs font-medium", row.isToday ? "text-emerald-300" : row.isFuture ? "text-zinc-500" : "text-zinc-200"].join(" ")}>
          {row.day}
        </div>
        <div className={["text-[10px] capitalize", isWeekend ? "text-zinc-600" : "text-zinc-700"].join(" ")}>{weekday}</div>
      </td>

      {/* Entrada */}
      <td className="py-1.5 px-2 text-right text-xs">
        <ItemList items={row.entries} type="in" />
      </td>

      {/* Saída */}
      <td className="py-1.5 px-2 text-right text-xs">
        <ItemList items={row.exits} type="out" />
      </td>

      {/* Saldo */}
      <td className={["py-1.5 px-2 text-right text-xs font-mono", textColor].join(" ")}>
        {fmtShort(row.balance)}
      </td>

      {/* Add button */}
      <td className="py-1 px-1 w-6">
        <button
          onClick={() => onAddTransaction(row.date)}
          className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-500 hover:text-emerald-400 text-base leading-none"
          title="Registrar movimentação"
        >+</button>
      </td>
    </tr>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function DailyTab() {
  const now = new Date();
  const [startMonth, setStartMonth] = useState(now.getMonth() + 1);
  const [startYear, setStartYear] = useState(now.getFullYear());
  const [rows, setRows] = useState<DailyRow[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [quickDate, setQuickDate] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      const [{ rows: r }, accs] = await Promise.all([
        getDailyData(startMonth, startYear, MONTHS_PER_PAGE),
        getBankAccounts(),
      ]);
      setRows(r);
      setAccounts(accs);
    });
  }, [startMonth, startYear]);

  useEffect(() => { load(); }, [load]);

  function prev() {
    const s = shiftMonths(startMonth, startYear, -MONTHS_PER_PAGE);
    setStartMonth(s.month);
    setStartYear(s.year);
  }

  function next() {
    const s = shiftMonths(startMonth, startYear, MONTHS_PER_PAGE);
    setStartMonth(s.month);
    setStartYear(s.year);
  }

  // Range label: "Abril – Junho 2026"
  const endMonth = shiftMonths(startMonth, startYear, MONTHS_PER_PAGE - 1);
  const startLabel = new Date(startYear, startMonth - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  const endLabel = new Date(endMonth.year, endMonth.month - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  const rangeLabel = `${startLabel} – ${endLabel}`;

  const todayRow = rows.find((r) => r.isToday);

  // Color legend
  const legend = [
    { label: "< R$1k", cls: "bg-red-900/50" },
    { label: "1k–1,5k", cls: "bg-yellow-900/40" },
    { label: "1,5k–2k", cls: "bg-emerald-900/30" },
    { label: "> R$2k", cls: "bg-emerald-800/40" },
  ];

  // Group rows by month into separate tables
  type MonthGroup = { month: number; year: number; rows: DailyRow[] };
  const monthGroups: MonthGroup[] = [];
  for (const row of rows) {
    const last = monthGroups[monthGroups.length - 1];
    if (!last || last.month !== row.month || last.year !== row.year) {
      monthGroups.push({ month: row.month, year: row.year, rows: [row] });
    } else {
      last.rows.push(row);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={prev} className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-zinc-200 hover:border-zinc-500 transition-colors">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="text-sm font-semibold text-zinc-200 capitalize text-center min-w-[16rem]">{rangeLabel}</h3>
          <button onClick={next} className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-zinc-200 hover:border-zinc-500 transition-colors">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center gap-3">
          {legend.map((l) => (
            <div key={l.label} className="hidden sm:flex items-center gap-1.5">
              <div className={`h-3 w-3 rounded-sm ${l.cls}`} />
              <span className="text-xs text-zinc-600">{l.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3 tables side by side */}
      <div className="grid grid-cols-3 gap-3 items-start">
        {monthGroups.map((g) => (
          <MonthTable
            key={`${g.year}-${g.month}`}
            month={g.month}
            year={g.year}
            rows={g.rows}
            todayRow={g.rows.find((r) => r.isToday)}
            onAddTransaction={setQuickDate}
          />
        ))}
      </div>

      <p className="text-xs text-zinc-700 text-center">
        Passe o mouse sobre valores para ver o detalhamento · Clique em + para registrar · * = previsto
      </p>

      {quickDate && accounts.length > 0 && (
        <QuickTransactionModal
          date={quickDate}
          accounts={accounts}
          onClose={() => setQuickDate(null)}
          onSave={load}
        />
      )}
    </div>
  );
}
