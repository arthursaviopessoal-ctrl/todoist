import { getGoals } from "@/lib/actions/actions";
import { GoalsView } from "@/components/goals/GoalsView";

export default async function MetasPage() {
  const goals = await getGoals();
  return (
    <div className="h-full">
      <GoalsView goals={goals} />
    </div>
  );
}
