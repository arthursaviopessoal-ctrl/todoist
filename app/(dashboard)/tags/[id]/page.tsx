import { notFound } from "next/navigation";
import { getTagById, getTasksByTag, getProjects, getTags } from "@/lib/actions/actions";
import { TagTaskList } from "@/components/projects/TagTaskList";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function TagPage({ params }: Props) {
  const { id } = await params;

  const [tag, tasks, projects, tags] = await Promise.all([
    getTagById(id),
    getTasksByTag(id),
    getProjects(),
    getTags(),
  ]);

  if (!tag) notFound();

  return (
    <div className="h-full">
      <TagTaskList tasks={tasks} tag={tag} projects={projects} tags={tags} />
    </div>
  );
}
