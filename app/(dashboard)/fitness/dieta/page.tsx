import { getDietWeek } from "@/lib/actions/fitness-actions";
import { DietView } from "@/components/fitness/DietView";

export default async function DietaPage() {
  const dietWeek = await getDietWeek();
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-slate-800 px-6 py-4 flex-shrink-0">
        <h1 className="text-xl font-bold text-slate-100">Dieta</h1>
        <p className="text-sm text-slate-500 mt-0.5">Seu plano alimentar semanal</p>
      </div>
      <DietView initialData={dietWeek} />
    </div>
  );
}
