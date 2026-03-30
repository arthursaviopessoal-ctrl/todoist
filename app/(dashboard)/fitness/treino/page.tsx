import { getWorkoutWeek } from "@/lib/actions/fitness-actions";
import { WorkoutView } from "@/components/fitness/WorkoutView";

export default async function TreinoPage() {
  const workoutWeek = await getWorkoutWeek();
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-slate-800 px-6 py-4 flex-shrink-0">
        <h1 className="text-xl font-bold text-slate-100">Treino</h1>
        <p className="text-sm text-slate-500 mt-0.5">Seu plano de treino semanal</p>
      </div>
      <WorkoutView initialData={workoutWeek} />
    </div>
  );
}
