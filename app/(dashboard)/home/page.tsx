import { getTodayTasks, getHabits } from "@/lib/actions/actions";
import { HomeView } from "@/components/home/HomeView";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [todayTasks, habits] = await Promise.all([
    getTodayTasks(),
    getHabits(),
  ]);

  const userName = user?.user_metadata?.full_name ?? user?.email ?? null;

  return (
    <div className="h-full">
      <HomeView
        todayTasks={todayTasks}
        habits={habits}
        userName={userName}
      />
    </div>
  );
}
