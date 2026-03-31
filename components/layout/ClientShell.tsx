"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import type { Project, Tag } from "@/types/database";

interface ClientShellProps {
  children: React.ReactNode;
  projects: Project[];
  tags: Tag[];
}

export function ClientShell({ children, projects, tags }: ClientShellProps) {
  const [showModal, setShowModal] = useState(false);

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
      {children}

      {/* Floating "+" button */}
      <button
        onClick={() => setShowModal(true)}
        title="Nova tarefa"
        className="fixed bottom-8 right-8 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-900/50 hover:bg-emerald-500 transition-all active:scale-[0.95] hover:shadow-xl hover:shadow-emerald-900/60"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      {showModal && (
        <AddTaskModal
          projects={projects}
          tags={tags}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
