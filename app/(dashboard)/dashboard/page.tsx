import { getTodayTasks, getOverdueTasks, getProjects, getTags } from "@/lib/actions/actions";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";

export default async function DashboardPage() {
  const [tasks, overdueTasks, projects, tags] = await Promise.all([
    getTodayTasks(),
    getOverdueTasks(),
    getProjects(),
    getTags(),
  ]);

  return (
    <div className="h-full">
      <KanbanBoard
        initialTasks={tasks}
        overdueTasks={overdueTasks}
        projects={projects}
        tags={tags}
      />
    </div>
  );
}
