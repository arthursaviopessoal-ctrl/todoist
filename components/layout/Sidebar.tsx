"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  BarChart2,
  FolderKanban,
  Tag,
  LogOut,
  Plus,
  ChevronDown,
  X,
  GripVertical,
  Dumbbell,
  Salad,
} from "lucide-react";
import { useState, useTransition, useEffect } from "react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import type { Project, Tag as TagType } from "@/types/database";
import { signOut, createProject } from "@/lib/actions/actions";

interface SidebarProps {
  projects: Project[];
  tags: TagType[];
}

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Hoje" },
  { href: "/week", icon: CalendarDays, label: "Esta semana" },
  { href: "/agenda", icon: CalendarDays, label: "Agenda" },
  { href: "/analytics", icon: BarChart2, label: "Análises" },
];

const PROJECT_COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#ef4444",
  "#06b6d4", "#8b5cf6", "#f97316", "#ec4899",
  "#84cc16", "#6b7280",
];

const LS_KEY = "routine-projects-order";

function sortByStoredOrder(projects: Project[]): Project[] {
  try {
    const stored: string[] = JSON.parse(localStorage.getItem(LS_KEY) ?? "[]");
    if (!stored.length) return projects;
    const map = new Map(projects.map((p) => [p.id, p]));
    const ordered = stored.flatMap((id) => (map.has(id) ? [map.get(id)!] : []));
    const newOnes = projects.filter((p) => !stored.includes(p.id));
    return [...ordered, ...newOnes];
  } catch {
    return projects;
  }
}

export function Sidebar({ projects, tags }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [projectsOpen, setProjectsOpen] = useState(true);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [fitnessOpen, setFitnessOpen] = useState(pathname.startsWith("/fitness"));
  const [showNewProject, setShowNewProject] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectColor, setProjectColor] = useState(PROJECT_COLORS[0]);
  const [projectError, setProjectError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [orderedProjects, setOrderedProjects] = useState<Project[]>(projects);

  // Apply stored order once on client mount
  useEffect(() => {
    setOrderedProjects(sortByStoredOrder(projects));
  }, [projects]);

  function handleDragEnd(result: DropResult) {
    if (!result.destination) return;
    const next = [...orderedProjects];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    setOrderedProjects(next);
    localStorage.setItem(LS_KEY, JSON.stringify(next.map((p) => p.id)));
  }

  function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projectName.trim()) return;
    setProjectError("");
    startTransition(async () => {
      const result = await createProject(projectName.trim(), projectColor);
      if (result?.error) {
        setProjectError(result.error);
      } else {
        setProjectName("");
        setProjectColor(PROJECT_COLORS[0]);
        setShowNewProject(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <aside className="flex h-full w-64 flex-col border-r border-slate-800 bg-slate-900/50 px-3 py-4">
        {/* Logo */}
        <div className="mb-6 px-2">
          <h1 className="text-lg font-bold text-slate-100 tracking-tight">
            <span className="text-emerald-400">●</span> Routine
          </h1>
        </div>

        {/* Main Nav */}
        <nav className="flex flex-col gap-0.5">
          {navItems.map(({ href, icon: Icon, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={[
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors active:scale-[0.98]",
                  active
                    ? "bg-emerald-600/20 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200",
                ].join(" ")}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="my-4 h-px bg-slate-800" />

        {/* Projects */}
        <div className="flex-1 overflow-y-auto">
          <button
            onClick={() => setProjectsOpen((o) => !o)}
            className="flex w-full items-center justify-between px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-400 transition-colors active:scale-[0.98]"
          >
            <span className="flex items-center gap-1.5">
              <FolderKanban className="h-3.5 w-3.5" />
              Projetos
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${projectsOpen ? "rotate-0" : "-rotate-90"}`}
            />
          </button>

          {projectsOpen && (
            <div className="mt-1 flex flex-col gap-0.5">
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="sidebar-projects">
                  {(provided) => (
                    <div ref={provided.innerRef} {...provided.droppableProps} className="flex flex-col gap-0.5">
                      {orderedProjects.map((project, index) => (
                        <Draggable key={project.id} draggableId={project.id} index={index}>
                          {(drag, snapshot) => (
                            <div
                              ref={drag.innerRef}
                              {...drag.draggableProps}
                              className={`flex items-center gap-1 rounded-lg transition-colors ${snapshot.isDragging ? "bg-slate-800 opacity-90" : ""}`}
                            >
                              <span
                                {...drag.dragHandleProps}
                                className="flex-shrink-0 cursor-grab pl-1 text-slate-700 hover:text-slate-500 active:cursor-grabbing"
                              >
                                <GripVertical className="h-3.5 w-3.5" />
                              </span>
                              <Link
                                href={`/projects/${project.id}`}
                                className="flex flex-1 min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors active:scale-[0.98]"
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: project.color }}
                                />
                                <span className="truncate">{project.name}</span>
                              </Link>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>

              <button
                onClick={() => setShowNewProject(true)}
                className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-slate-600 hover:text-slate-400 transition-colors active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" /> Novo projeto
              </button>
            </div>
          )}

          <div className="my-2 h-px bg-slate-800/60" />

          {/* Tags */}
          <button
            onClick={() => setTagsOpen((o) => !o)}
            className="flex w-full items-center justify-between px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-400 transition-colors active:scale-[0.98]"
          >
            <span className="flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" />
              Tags
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${tagsOpen ? "rotate-0" : "-rotate-90"}`}
            />
          </button>

          {tagsOpen && (
            <div className="mt-1 flex flex-col gap-0.5">
              {tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/tags/${tag.id}`}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors active:scale-[0.98]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: tag.color }}
                  />
                  <span className="truncate">{tag.name}</span>
                </Link>
              ))}
            </div>
          )}
          <div className="my-2 h-px bg-slate-800/60" />

          {/* Fitness */}
          <button
            onClick={() => setFitnessOpen((o) => !o)}
            className="flex w-full items-center justify-between px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-400 transition-colors active:scale-[0.98]"
          >
            <span className="flex items-center gap-1.5">
              <Dumbbell className="h-3.5 w-3.5" />
              Fitness
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${fitnessOpen ? "rotate-0" : "-rotate-90"}`}
            />
          </button>

          {fitnessOpen && (
            <div className="mt-1 flex flex-col gap-0.5">
              <Link
                href="/fitness/treino"
                className={[
                  "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors active:scale-[0.98]",
                  pathname === "/fitness/treino"
                    ? "bg-emerald-600/20 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200",
                ].join(" ")}
              >
                <Dumbbell className="h-3.5 w-3.5 flex-shrink-0" />
                Treino
              </Link>
              <Link
                href="/fitness/dieta"
                className={[
                  "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors active:scale-[0.98]",
                  pathname === "/fitness/dieta"
                    ? "bg-emerald-600/20 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200",
                ].join(" ")}
              >
                <Salad className="h-3.5 w-3.5 flex-shrink-0" />
                Dieta
              </Link>
            </div>
          )}
        </div>

        {/* Sign out */}
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-800 hover:text-red-400 transition-colors active:scale-[0.98]"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </form>
      </aside>

      {/* New Project Modal */}
      {showNewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">Novo projeto</h2>
              <button
                onClick={() => { setShowNewProject(false); setProjectError(""); }}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-300 transition-colors active:scale-[0.98]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="flex flex-col gap-4 p-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-300">Nome</label>
                <input
                  type="text"
                  placeholder="Ex: Trabalho, Pessoal..."
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  autoFocus
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-300">Cor</label>
                <div className="flex flex-wrap gap-2">
                  {PROJECT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setProjectColor(color)}
                      className="h-6 w-6 rounded-full transition-transform active:scale-[0.98]"
                      style={{
                        backgroundColor: color,
                        outline: projectColor === color ? `2px solid ${color}` : "none",
                        outlineOffset: "2px",
                      }}
                    />
                  ))}
                </div>
              </div>

              {projectError && (
                <p className="text-sm text-red-400">{projectError}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => { setShowNewProject(false); setProjectError(""); }}
                  className="rounded-lg px-4 py-2 text-sm text-slate-400 hover:bg-slate-800 transition-colors active:scale-[0.98]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending || !projectName.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors active:scale-[0.98]"
                >
                  {isPending && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  Criar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
