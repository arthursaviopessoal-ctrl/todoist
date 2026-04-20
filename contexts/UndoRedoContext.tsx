"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type UndoRedoEntry = {
  label: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
};

type UndoRedoCtx = {
  push: (entry: UndoRedoEntry) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  lastAction: string | null;
  clearLastAction: () => void;
};

const Ctx = createContext<UndoRedoCtx | null>(null);

const MAX_STACK = 20;

export function UndoRedoProvider({ children }: { children: React.ReactNode }) {
  const undoStack = useRef<UndoRedoEntry[]>([]);
  const redoStack = useRef<UndoRedoEntry[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const sync = useCallback(() => {
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

  const push = useCallback((entry: UndoRedoEntry) => {
    undoStack.current.push(entry);
    if (undoStack.current.length > MAX_STACK) undoStack.current.shift();
    redoStack.current = [];
    setLastAction(entry.label);
    sync();
  }, [sync]);

  const undo = useCallback(() => {
    const entry = undoStack.current.pop();
    if (!entry) return;
    redoStack.current.push(entry);
    setLastAction(`Desfeito: ${entry.label}`);
    entry.undo().then(sync);
    sync();
  }, [sync]);

  const redo = useCallback(() => {
    const entry = redoStack.current.pop();
    if (!entry) return;
    undoStack.current.push(entry);
    setLastAction(`Refeito: ${entry.label}`);
    entry.redo().then(sync);
    sync();
  }, [sync]);

  const clearLastAction = useCallback(() => setLastAction(null), []);

  // Keyboard shortcuts: Ctrl+Z / Cmd+Z and Ctrl+Y / Ctrl+Shift+Z / Cmd+Shift+Z
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const ctrl = e.ctrlKey || e.metaKey;
      if (!ctrl) return;
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        if (undoStack.current.length > 0) undo();
      } else if (e.key === "y" || (e.key === "z" && e.shiftKey)) {
        e.preventDefault();
        if (redoStack.current.length > 0) redo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  return (
    <Ctx.Provider value={{ push, undo, redo, canUndo, canRedo, lastAction, clearLastAction }}>
      {children}
    </Ctx.Provider>
  );
}

export function useUndoRedo() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useUndoRedo must be inside UndoRedoProvider");
  return ctx;
}
