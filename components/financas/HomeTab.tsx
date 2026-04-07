"use client";

import { useState, useEffect, useCallback } from "react";
import { Wallet, TrendingDown, AlertCircle, ShoppingBag, TrendingUp } from "lucide-react";
import { getFinancasHomeData } from "@/lib/actions/financas-actions";
import type { FinancasHomeData } from "@/lib/actions/financas-actions";
import { PURCHASE_CATEGORY_LABELS } from "@/types/database";

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color: string;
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

  const load = useCallback(async () => {
    const result = await getFinancasHomeData();
    setData(result);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <div className="flex items-center justify-center h-40">
        <p className="text-zinc-600 text-sm">Carregando...</p>
      </div>
    );
  }

  const totalDisplay = showInvestments
    ? data.totalChecking + data.totalInvestment
    : data.totalChecking;

  const monthlyCost = data.monthlyCardTotal + data.monthlyBillTotal;

  const now = new Date();
  const monthLabel = now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-6">
      {/* Saldo atual */}
      <div className="rounded-2xl border border-zinc-700 bg-zinc-800/40 p-5">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm text-zinc-400">Saldo disponível em conta</p>
          <button
            onClick={() => setShowInvestments((v) => !v)}
            className={[
              "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors",
              showInvestments
                ? "border-amber-600/50 bg-amber-600/20 text-amber-400"
                : "border-zinc-700 text-zinc-500 hover:text-zinc-300",
            ].join(" ")}
          >
            <TrendingUp className="h-3 w-3" />
            {showInvestments ? "Com investimentos" : "Incluir investimentos"}
          </button>
        </div>
        <p className="text-4xl font-bold text-zinc-100">{fmt(totalDisplay)}</p>
        {showInvestments && (
          <p className="text-xs text-zinc-600 mt-1.5">
            {fmt(data.totalChecking)} em conta + {fmt(data.totalInvestment)} em investimentos
          </p>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          icon={TrendingDown}
          label={`Custo mensal — ${monthLabel}`}
          value={fmt(monthlyCost)}
          sub={`${fmt(data.monthlyCardTotal)} cartões + ${fmt(data.monthlyBillTotal)} contas`}
          color="#ef4444"
        />
        <StatCard
          icon={AlertCircle}
          label="Contas a pagar este mês"
          value={String(data.unpaidBills.length)}
          sub={
            data.unpaidBills.length > 0
              ? `Total: ${fmt(data.unpaidBills.reduce((s, b) => s + Number(b.amount), 0))}`
              : "Tudo em dia!"
          }
          color="#f59e0b"
        />
        <StatCard
          icon={Wallet}
          label="Patrimônio total"
          value={fmt(data.totalChecking + data.totalInvestment)}
          sub={`${fmt(data.totalInvestment)} em investimentos`}
          color="#10b981"
        />
      </div>

      {/* Contas a pagar */}
      {data.unpaidBills.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400" />
            Contas a pagar
          </h3>
          <div className="flex flex-col gap-2">
            {data.unpaidBills.map((bill) => (
              <div
                key={bill.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">{bill.name}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Vence dia {bill.due_day}
                    {bill.card && (
                      <span className="ml-2 text-zinc-600">• {bill.card.name}</span>
                    )}
                  </p>
                </div>
                <span className="text-sm font-semibold text-red-400">{fmt(Number(bill.amount))}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Últimas compras */}
      {data.recentPurchases.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-zinc-400" />
            Últimas compras
          </h3>
          <div className="flex flex-col gap-2">
            {data.recentPurchases.map((p) => {
              const cat = PURCHASE_CATEGORY_LABELS[p.category as keyof typeof PURCHASE_CATEGORY_LABELS] ?? p.category;
              const dateStr = new Date(p.purchase_date + "T00:00:00").toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                year: "2-digit",
              });
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3"
                >
                  <div
                    className="h-2 w-2 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: p.card_color }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">{p.name}</p>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      {p.card_name} · {cat} · {dateStr}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-zinc-200">{fmt(Number(p.total_amount))}</p>
                    {p.is_installment && (
                      <p className="text-xs text-zinc-600">{p.installments_count}x {fmt(Number(p.installment_amount))}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
