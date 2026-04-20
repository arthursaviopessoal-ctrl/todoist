"use client";

import { useEffect, useState } from "react";
import { Menu, RotateCcw, RotateCw } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { UndoRedoProvider, useUndoRedo } from "@/contexts/UndoRedoContext";
import type { Project, Tag } from "@/types/database";

interface ClientShellProps {
  children: React.ReactNode;
  projects: Project[];
  tags: Tag[];
}

function UndoRedoToast() {
  const { canUndo, canRedo, undo, redo, lastAction, clearLastAction } = useUndoRedo();
  const [visible, setVisible] = useState(false);

  // Show toast briefly when an action is pushed
  useEffect(() => {
    if (!lastAction) return;
    setVisible(true);
    const t = setTimeout(() => {
      setVisible(false);
      clearLastAction();
    }, 4000);
    return () => clearTimeout(t);
  }, [lastAction, clearLastAction]);

  if (!visible && !canUndo && !canRedo) return null;
  if (!visible) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl px-4 py-2.5 text-sm text-zinc-300 animate-in slide-in-from-bottom-2 duration-200">
      <span className="max-w-[200px] truncate text-xs text-zinc-400">{lastAction}</span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => { undo(); setVisible(true); }}
          disabled={!canUndo}
          title="Desfazer (Ctrl+Z)"
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Desfazer
        </button>
        <button
          onClick={() => { redo(); setVisible(true); }}
          disabled={!canRedo}
          title="Refazer (Ctrl+Y)"
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Refazer
        </button>
      </div>
    </div>
  );
}

function Shell({ children, projects, tags }: ClientShellProps) {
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
          <div
            className="fixed inset-0 z-40 bg-black/70 md:hidden"
            onClick={() => setDrawerOpen(false)}
          />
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
      </div>

      <UndoRedoToast />
    </>
  );
}

export function ClientShell({ children, projects, tags }: ClientShellProps) {
  return (
    <UndoRedoProvider>
      <Shell projects={projects} tags={tags}>
        {children}
      </Shell>
    </UndoRedoProvider>
  );
}
