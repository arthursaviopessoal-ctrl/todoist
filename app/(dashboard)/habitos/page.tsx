import { getHabits } from "@/lib/actions/actions";
import { HabitsView } from "@/components/habits/HabitsView";

export default async function HabitosPage() {
  const habits = await getHabits();

  return (
    <div className="h-full">
      <HabitsView habits={habits} />
    </div>
  );
}
