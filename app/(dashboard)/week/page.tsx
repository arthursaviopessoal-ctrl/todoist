import { getWeekTasks, getProjects, getTags } from "@/lib/actions/actions";
import { WeekView } from "@/components/tasks/WeekView";

export default async function WeekPage() {
  const [tasks, projects, tags] = await Promise.all([
    getWeekTasks(),
    getProjects(),
    getTags(),
  ]);

  return (
    <div className="h-full">
      <WeekView tasks={tasks} projects={projects} tags={tags} />
    </div>
  );
}
