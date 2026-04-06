import { getAnalyticsData } from "@/lib/actions/actions";
import { AnalyticsCharts } from "@/components/analytics/AnalyticsCharts";

export default async function AnalyticsPage() {
  const { dailyData, priorityBreakdown } = await getAnalyticsData();

  return (
    <div className="flex flex-col gap-0">
      <div className="border-b border-zinc-800 px-6 py-4">
        <h2 className="text-lg font-semibold text-zinc-100">Análises</h2>
        <p className="text-sm text-zinc-500">Resumo dos últimos 7 dias</p>
      </div>
      <div className="p-6 max-w-3xl">
        <AnalyticsCharts dailyData={dailyData} priorityBreakdown={priorityBreakdown} />
      </div>
    </div>
  );
}
