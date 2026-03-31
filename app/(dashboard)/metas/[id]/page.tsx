import { notFound } from "next/navigation";
import { getGoalById, getProjects, getTags } from "@/lib/actions/actions";
import { GoalDetail } from "@/components/goals/GoalDetail";
import { createClient } from "@/lib/supabase/server";

export default async function GoalPage({ params }: { params: { id: string } }) {
  const supabase = await createClient();
  const db = supabase as any;

  const [goal, projects, tags] = await Promise.all([
    getGoalById(params.id),
    getProjects(),
    getTags(),
  ]);

  if (!goal) notFound();

  // Fetch all user tasks for linking
  const { data: { user } } = await supabase.auth.getUser();
  const { data: taskRows } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .eq("user_id", user!.id)
    .eq("is_completed", false)
    .order("created_at", { ascending: false });

  const allTasks = (taskRows ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  }));

  return (
    <div className="h-full">
      <GoalDetail goal={goal} allTasks={allTasks} projects={projects} tags={tags} />
    </div>
  );
}
