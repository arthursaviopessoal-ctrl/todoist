import { getWeekTasks, getProjects, getTags, getOverdueTasks } from "@/lib/actions/actions";
import { WeekView } from "@/components/tasks/WeekView";

export default async function WeekPage() {
  const [tasks, projects, tags, overdueTasks] = await Promise.all([
    getWeekTasks(),
    getProjects(),
    getTags(),
    getOverdueTasks(),
  ]);

  return (
    <div className="h-full">
      <WeekView tasks={tasks} projects={projects} tags={tags} overdueTasks={overdueTasks} />
    </div>
  );
}
