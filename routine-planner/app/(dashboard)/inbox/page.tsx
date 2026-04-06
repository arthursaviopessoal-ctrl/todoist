import { getInboxTasks, getProjects, getTags } from "@/lib/actions/actions";
import { InboxView } from "@/components/inbox/InboxView";

export default async function InboxPage() {
  const [tasks, projects, tags] = await Promise.all([
    getInboxTasks(),
    getProjects(),
    getTags(),
  ]);

  return (
    <div className="h-full">
      <InboxView tasks={tasks} projects={projects} tags={tags} />
    </div>
  );
}
