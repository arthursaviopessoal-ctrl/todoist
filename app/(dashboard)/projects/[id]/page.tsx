import { notFound } from "next/navigation";
import {
  getProjectById,
  getTasksByProject,
  getProjects,
  getTags,
} from "@/lib/actions/actions";
import { ProjectTaskList } from "@/components/projects/ProjectTaskList";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: Props) {
  const { id } = await params;

  const [project, tasks, allProjects, tags] = await Promise.all([
    getProjectById(id),
    getTasksByProject(id),
    getProjects(),
    getTags(),
  ]);

  if (!project) notFound();

  return (
    <div className="h-full">
      <ProjectTaskList
        tasks={tasks}
        project={project}
        allProjects={allProjects}
        tags={tags}
      />
    </div>
  );
}
