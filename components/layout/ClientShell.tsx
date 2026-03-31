"use client";

import { useState } from "react";
import { Plus, Menu } from "lucide-react";
import { AddTaskModal } from "@/components/tasks/AddTaskModal";
import { Sidebar } from "@/components/layout/Sidebar";
import type { Project, Tag } from "@/types/database";

interface ClientShellProps {
  children: React.ReactNode;
  projects: Project[];
  tags: Tag[];
}

export function ClientShell({ children, projects, tags }: ClientShellProps) {
  const [showModal, setShowModal] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden md:flex h-full">
        <Sidebar projects={projects} tags={tags} />
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/70 md:hidden"
            onClick={() => setDrawerOpen(false)}
          />
          {/* Drawer panel */}
          <div className="fixed inset-y-0 left-0 z-50 md:hidden flex h-full">
            <Sidebar
              projects={projects}
              tags={tags}
              onMobileClose={() => setDrawerOpen(false)}
            />
          </div>
        </>
      )}

      {/* Main area */}
      <div className="relative flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center gap-3 border-b border-zinc-800 bg-black px-4 py-3 flex-shrink-0">
          <button
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-base font-bold text-zinc-100 tracking-tight">
            <span className="text-emerald-400">●</span> Routine
          </span>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>

        {/* Floating "+" button */}
        <button
          onClick={() => setShowModal(true)}
          title="Nova tarefa"
          className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-900/50 hover:bg-emerald-500 transition-all active:scale-[0.95] hover:shadow-xl hover:shadow-emerald-900/60"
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
    </>
  );
}
