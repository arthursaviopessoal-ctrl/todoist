import { getTodayTasks, getProjects, getTags } from "@/lib/actions/actions";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";

export default async function DashboardPage() {
  const [tasks, projects, tags] = await Promise.all([
    getTodayTasks(),
    getProjects(),
    getTags(),
  ]);

  return (
    <div className="h-full">
      <KanbanBoard
        initialTasks={tasks}
        projects={projects}
        tags={tags}
      />
    </div>
  );
}
