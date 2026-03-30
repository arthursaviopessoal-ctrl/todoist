"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

interface DailyData {
  label: string;
  total: number;
  completed: number;
}

interface PriorityData {
  priority: string;
  count: number;
}

interface AnalyticsChartsProps {
  dailyData: DailyData[];
  priorityBreakdown: PriorityData[];
}

const PRIORITY_COLORS = ["#ef4444", "#f59e0b", "#3b82f6", "#6b7280"];

const tooltipStyle = {
  backgroundColor: "#0f172a",
  border: "1px solid #1e293b",
  borderRadius: "8px",
  color: "#f1f5f9",
  fontSize: "12px",
};

export function AnalyticsCharts({ dailyData, priorityBreakdown }: AnalyticsChartsProps) {
  const totalTasks = dailyData.reduce((s, d) => s + d.total, 0);
  const completedTasks = dailyData.reduce((s, d) => s + d.completed, 0);
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Tarefas (7d)", value: totalTasks, color: "text-slate-100" },
          { label: "Concluídas", value: completedTasks, color: "text-emerald-400" },
          { label: "Taxa de conclusão", value: `${completionRate}%`, color: "text-teal-400" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
          >
            <p className="text-xs text-slate-500 uppercase tracking-wide">{stat.label}</p>
            <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Daily bar chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-300">Tarefas por dia (últimos 7 dias)</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={dailyData} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "#64748b", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#64748b", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#1e293b" }} />
            <Bar dataKey="total" name="Total" fill="#334155" radius={[4, 4, 0, 0]} />
            <Bar dataKey="completed" name="Concluídas" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Priority pie chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-300">Distribuição por prioridade</h3>
        {priorityBreakdown.every((p) => p.count === 0) ? (
          <p className="py-8 text-center text-sm text-slate-600">Nenhuma tarefa no período.</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={priorityBreakdown.filter((p) => p.count > 0)}
                dataKey="count"
                nameKey="priority"
                cx="50%"
                cy="50%"
                outerRadius={80}
                innerRadius={50}
                paddingAngle={3}
              >
                {priorityBreakdown.map((entry, index) => (
                  <Cell key={entry.priority} fill={PRIORITY_COLORS[index % PRIORITY_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend
                formatter={(value) => (
                  <span style={{ color: "#94a3b8", fontSize: "12px" }}>{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
