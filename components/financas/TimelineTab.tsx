"use client";

import { useState, useTransition, useEffect } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { getTimelineData, type MonthData } from "@/lib/actions/financas-actions";
import { PURCHASE_CATEGORY_LABELS, type PurchaseCategory } from "@/types/database";

const ALL_CATEGORIES = Object.keys(PURCHASE_CATEGORY_LABELS) as PurchaseCategory[];

const CATEGORY_COLORS: Record<string, string> = {
  supermercado: "#10b981",
  casa: "#3b82f6",
  carro: "#f59e0b",
  lazer: "#ec4899",
  saude: "#06b6d4",
  educacao: "#8b5cf6",
  restaurante: "#f97316",
  transporte: "#84cc16",
  assinatura: "#6366f1",
  outro: "#6b7280",
};

function fmt(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: any[]; label?: string }) {
  if (!active || !payload?.length) return null;

  const data = payload[0]?.payload as MonthData & { filteredTotal: number };
  const cats = Object.entries(data.byCategory)
    .filter(([, v]) => v > 0)
    .sort(([, a], [, b]) => b - a);

  return (
    <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-3 shadow-xl text-xs min-w-[180px]">
      <p className="font-semibold text-zinc-200 mb-2 capitalize">{label}</p>
      {cats.map(([cat, val]) => (
        <div key={cat} className="flex justify-between gap-4 mb-1">
          <span style={{ color: CATEGORY_COLORS[cat] ?? "#6b7280" }}>
            {PURCHASE_CATEGORY_LABELS[cat as PurchaseCategory] ?? cat}
          </span>
          <span className="text-zinc-300">{fmt(val)}</span>
        </div>
      ))}
      <div className="border-t border-zinc-700 mt-2 pt-2 flex justify-between font-semibold">
        <span className="text-zinc-400">Total</span>
        <span className="text-zinc-100">{fmt(data.filteredTotal)}</span>
      </div>
      {data.isProjection && (
        <p className="text-zinc-600 mt-1.5 italic">Projeção</p>
      )}
    </div>
  );
}

export function TimelineTab() {
  const [data, setData] = useState<MonthData[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [range, setRange] = useState<"3" | "6" | "12">("6");
  const [, startTransition] = useTransition();

  useEffect(() => {
    const back = range === "3" ? 2 : range === "6" ? 5 : 11;
    const ahead = range === "3" ? 3 : range === "6" ? 3 : 3;
    startTransition(async () => {
      const result = await getTimelineData(back, ahead);
      setData(result);
    });
  }, [range]);

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  }

  const isFiltered = selectedCategories.size > 0;

  const chartData = data.map((d) => {
    const filteredTotal = isFiltered
      ? Object.entries(d.byCategory)
          .filter(([cat]) => selectedCategories.has(cat))
          .reduce((s, [, v]) => s + v, 0)
      : d.total;

    const filteredByCategory = isFiltered
      ? Object.fromEntries(Object.entries(d.byCategory).filter(([cat]) => selectedCategories.has(cat)))
      : d.byCategory;

    return { ...d, filteredTotal, byCategory: filteredByCategory };
  });

  const now = new Date();
  const currentLabel = new Date(now.getFullYear(), now.getMonth(), 1)
    .toLocaleDateString("pt-BR", { month: "short", year: "2-digit" })
    .replace(". de ", "/")
    .replace(".", "");

  const maxVal = Math.max(...chartData.map((d) => d.filteredTotal), 1);
  const usedCategories = Array.from(new Set(data.flatMap((d) => Object.keys(d.byCategory)))).filter((c) => {
    const total = data.reduce((s, d) => s + (d.byCategory[c] ?? 0), 0);
    return total > 0;
  });

  return (
    <div>
      {/* Controls */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex gap-1 rounded-lg border border-zinc-700 p-0.5">
          {(["3", "6", "12"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={["px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                range === r ? "bg-zinc-700 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"].join(" ")}
            >
              {r} meses
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-600">Linha sólida = real · tracejada = projeção</p>
      </div>

      {/* Chart */}
      {data.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-zinc-500 text-sm">
          Carregando...
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 mb-6">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis
                dataKey="label"
                tick={{ fill: "#71717a", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#71717a", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={70}
                tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                domain={[0, Math.ceil(maxVal * 1.15)]}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine
                x={currentLabel}
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeOpacity={0.5}
              />
              {/* Real months line */}
              <Line
                type="monotone"
                dataKey={(d: MonthData & { filteredTotal: number }) =>
                  d.isProjection ? null : d.filteredTotal
                }
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ fill: "#10b981", r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6, fill: "#10b981" }}
                connectNulls={false}
                name="real"
              />
              {/* Projection line */}
              <Line
                type="monotone"
                dataKey={(d: MonthData & { filteredTotal: number }) =>
                  d.isProjection || (d.month === chartData.find((x) => x.isProjection)?.month && d.year === chartData.find((x) => x.isProjection)?.year)
                    ? d.filteredTotal
                    : null
                }
                stroke="#10b981"
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeOpacity={0.5}
                dot={{ fill: "#10b981", r: 3, strokeWidth: 0, opacity: 0.5 }}
                connectNulls={false}
                name="projeção"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Category filters */}
      {usedCategories.length > 0 && (
        <div>
          <p className="text-xs text-zinc-500 mb-2">Filtrar por categoria</p>
          <div className="flex flex-wrap gap-2 mb-6">
            {usedCategories.map((cat) => {
              const active = selectedCategories.has(cat);
              const color = CATEGORY_COLORS[cat] ?? "#6b7280";
              return (
                <button
                  key={cat}
                  onClick={() => toggleCategory(cat)}
                  className={["flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors",
                    active
                      ? "border-transparent text-white"
                      : "border-zinc-700 text-zinc-400 hover:text-zinc-200"].join(" ")}
                  style={active ? { backgroundColor: color + "30", borderColor: color, color } : undefined}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                  {PURCHASE_CATEGORY_LABELS[cat as PurchaseCategory] ?? cat}
                </button>
              );
            })}
            {isFiltered && (
              <button
                onClick={() => setSelectedCategories(new Set())}
                className="px-3 py-1.5 rounded-full border border-zinc-700 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {/* Month breakdown table */}
      <div className="rounded-2xl border border-zinc-800 overflow-hidden">
        <div className="grid grid-cols-3 border-b border-zinc-800 px-4 py-2.5 text-xs text-zinc-500 font-medium">
          <span>Mês</span>
          <span className="text-right">Total</span>
          <span className="text-right">Status</span>
        </div>
        {chartData.map((d) => (
          <div key={`${d.year}-${d.month}`}
            className="grid grid-cols-3 px-4 py-2.5 border-b border-zinc-800/50 last:border-0 text-sm hover:bg-zinc-800/30 transition-colors">
            <span className="text-zinc-300 capitalize">{d.label}</span>
            <span className={["text-right font-medium", d.filteredTotal === 0 ? "text-zinc-600" : "text-zinc-100"].join(" ")}>
              {fmt(d.filteredTotal)}
            </span>
            <span className={["text-right text-xs", d.isProjection ? "text-zinc-600 italic" : "text-emerald-600"].join(" ")}>
              {d.isProjection ? "projeção" : "realizado"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
