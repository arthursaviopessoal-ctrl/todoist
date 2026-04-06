import { getTodayTasks, getProjects, getTags, getOverdueTasks } from "@/lib/actions/actions";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";

export default async function DashboardPage() {
  const [tasks, projects, tags, overdueTasks] = await Promise.all([
    getTodayTasks(),
    getProjects(),
    getTags(),
    getOverdueTasks(),
  ]);

  return (
    <div className="h-full">
      <KanbanBoard
        initialTasks={tasks}
        projects={projects}
        tags={tags}
        overdueTasks={overdueTasks}
      />
    </div>
  );
}
