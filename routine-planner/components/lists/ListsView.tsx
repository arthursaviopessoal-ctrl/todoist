"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { Plus, Trash2, X, Pencil, Check } from "lucide-react";
import type { ListWithItems, ListItem } from "@/types/database";
import {
  createList, updateList, deleteList,
  addListItem, toggleListItem, deleteListItem, updateListItem,
} from "@/lib/actions/actions";
import { useRouter } from "next/navigation";

interface ListsViewProps {
  lists: ListWithItems[];
}

export function ListsView({ lists }: ListsViewProps) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [isPending, startTransition] = useTransition();
  const [activeList, setActiveList] = useState<string | null>(
    lists.length > 0 ? lists[0].id : null
  );

  // Keep activeList valid when lists change
  useEffect(() => {
    if (activeList && !lists.find((l) => l.id === activeList)) {
      setActiveList(lists[0]?.id ?? null);
    }
  }, [lists, activeList]);

  function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (!newListName.trim()) return;
    startTransition(async () => {
      const result = await createList(newListName.trim());
      if (!result?.error) {
        setNewListName("");
        setShowCreate(false);
        router.refresh();
      }
    });
  }

  const current = lists.find((l) => l.id === activeList) ?? null;

  return (
    <div className="flex h-full">
      {/* Sidebar: list of lists */}
      <div className="w-56 flex-shrink-0 border-r border-zinc-800 flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 border-b border-zinc-800">
          <h1 className="text-sm font-semibold text-zinc-100">Listas</h1>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-emerald-400 transition-colors"
            title="Nova lista"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Create list inline */}
        {showCreate && (
          <form onSubmit={handleCreateList} className="px-3 py-2 border-b border-zinc-800">
            <input
              autoFocus
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="Nome da lista..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500 transition-colors"
              onKeyDown={(e) => e.key === "Escape" && setShowCreate(false)}
            />
            <div className="flex gap-1.5 mt-2">
              <button
                type="submit"
                disabled={isPending || !newListName.trim()}
                className="flex-1 rounded-lg bg-emerald-600 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
              >
                Criar
              </button>
              <button
                type="button"
                onClick={() => { setShowCreate(false); setNewListName(""); }}
                className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-800 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* List items */}
        <div className="flex-1 overflow-y-auto py-2">
          {lists.length === 0 && !showCreate && (
            <p className="px-4 py-6 text-xs text-zinc-600 text-center">Nenhuma lista ainda</p>
          )}
          {lists.map((list) => {
            const done = list.items.filter((i) => i.is_checked).length;
            return (
              <button
                key={list.id}
                onClick={() => setActiveList(list.id)}
                className={[
                  "w-full flex items-center justify-between px-4 py-2.5 text-left transition-colors",
                  activeList === list.id
                    ? "bg-emerald-600/10 text-emerald-400"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200",
                ].join(" ")}
              >
                <span className="text-sm truncate">{list.name}</span>
                {list.items.length > 0 && (
                  <span className="text-[10px] text-zinc-600 flex-shrink-0 ml-2">
                    {done}/{list.items.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main: list content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {current ? (
          <ListDetail
            list={current}
            onDeleted={() => {
              const remaining = lists.filter((l) => l.id !== current.id);
              setActiveList(remaining[0]?.id ?? null);
            }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3">
            <div className="text-4xl">📋</div>
            <p className="text-zinc-400 font-medium">Nenhuma lista selecionada</p>
            <p className="text-zinc-600 text-sm">Crie uma lista para começar</p>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors mt-1"
            >
              <Plus className="h-4 w-4" />
              Nova lista
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ListDetail({
  list,
  onDeleted,
}: {
  list: ListWithItems;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(list.name);
  const [newItem, setNewItem] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const pending = list.items.filter((i) => !i.is_checked);
  const done = list.items.filter((i) => i.is_checked);

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!editName.trim()) return;
    startTransition(async () => {
      await updateList(list.id, editName.trim());
      setEditing(false);
      router.refresh();
    });
  }

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newItem.trim()) return;
    const text = newItem.trim();
    setNewItem("");
    startTransition(async () => {
      await addListItem(list.id, text);
      router.refresh();
    });
  }

  function handleToggle(item: ListItem) {
    startTransition(async () => {
      await toggleListItem(item.id, !item.is_checked);
      router.refresh();
    });
  }

  function handleDeleteItem(id: string) {
    startTransition(async () => {
      await deleteListItem(id);
      router.refresh();
    });
  }

  function handleEditItem(id: string, text: string) {
    startTransition(async () => {
      await updateListItem(id, text);
      router.refresh();
    });
  }

  function handleDeleteList() {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    startTransition(async () => {
      await deleteList(list.id);
      onDeleted();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4 flex-shrink-0">
        {editing ? (
          <form onSubmit={handleRename} className="flex items-center gap-2 flex-1">
            <input
              autoFocus
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-emerald-500 transition-colors"
            />
            <button type="submit" className="rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-600/20 transition-colors">
              <Check className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 transition-colors">
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <h2 className="text-base font-semibold text-zinc-100 truncate">{list.name}</h2>
            <span className="text-xs text-zinc-600">{list.items.length} itens</span>
          </div>
        )}
        {!editing && (
          <div className="flex items-center gap-1 flex-shrink-0 ml-3">
            <button
              onClick={() => { setEditing(true); setEditName(list.name); }}
              className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-800 hover:text-zinc-400 transition-colors"
              title="Renomear"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleDeleteList}
              className={`rounded-lg px-2.5 py-1 text-xs transition-colors ${
                confirmDelete
                  ? "bg-red-600/20 text-red-400 border border-red-600/40"
                  : "text-zinc-600 hover:text-red-400 hover:bg-zinc-800"
              }`}
            >
              {confirmDelete ? "Confirmar" : <Trash2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {/* Add item */}
        <form onSubmit={handleAddItem} className="flex items-center gap-2 mb-5">
          <div className="h-4 w-4 flex-shrink-0 rounded-full border border-zinc-700" />
          <input
            ref={inputRef}
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="Adicionar item..."
            className="flex-1 bg-transparent text-sm text-zinc-300 placeholder-zinc-600 outline-none"
          />
          {newItem.trim() && (
            <button
              type="submit"
              className="text-xs text-emerald-500 hover:text-emerald-400 transition-colors flex-shrink-0"
            >
              Adicionar
            </button>
          )}
        </form>

        {/* Pending items */}
        {pending.length > 0 && (
          <div className="flex flex-col">
            {pending.map((item) => (
              <ItemRow key={item.id} item={item} onToggle={handleToggle} onDelete={handleDeleteItem} onEdit={handleEditItem} />
            ))}
          </div>
        )}

        {/* Divider + done items */}
        {done.length > 0 && (
          <div className="mt-4">
            {pending.length > 0 && <div className="h-px bg-zinc-800 mb-4" />}
            <p className="text-xs text-zinc-600 mb-2">{done.length} concluído{done.length !== 1 ? "s" : ""}</p>
            <div className="flex flex-col">
              {done.map((item) => (
                <ItemRow key={item.id} item={item} onToggle={handleToggle} onDelete={handleDeleteItem} onEdit={handleEditItem} />
              ))}
            </div>
          </div>
        )}

        {list.items.length === 0 && (
          <p className="text-sm text-zinc-600 text-center py-12">
            Nenhum item ainda — adicione o primeiro acima
          </p>
        )}
      </div>
    </div>
  );
}

function ItemRow({
  item,
  onToggle,
  onDelete,
  onEdit,
}: {
  item: ListItem;
  onToggle: (item: ListItem) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(item.text);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function handleSave() {
    if (editText.trim() && editText.trim() !== item.text) {
      onEdit(item.id, editText.trim());
    } else {
      setEditText(item.text);
    }
    setEditing(false);
  }

  return (
    <div className="group flex items-center gap-3 py-1.5">
      <button
        onClick={() => onToggle(item)}
        className="flex-shrink-0 h-4 w-4 rounded-full border-2 flex items-center justify-center transition-colors"
        style={{
          borderColor: item.is_checked ? "#10b981" : "#52525b",
          backgroundColor: item.is_checked ? "#10b981" : "transparent",
        }}
      >
        {item.is_checked && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
      </button>

      {editing ? (
        <input
          ref={inputRef}
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          onBlur={handleSave}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") { setEditText(item.text); setEditing(false); }
          }}
          className="flex-1 bg-transparent text-sm text-zinc-200 outline-none border-b border-zinc-600 focus:border-emerald-500 transition-colors pb-0.5"
        />
      ) : (
        <span
          onDoubleClick={() => !item.is_checked && setEditing(true)}
          className={`flex-1 text-sm leading-relaxed transition-colors select-none ${
            item.is_checked ? "line-through text-zinc-600" : "text-zinc-300 cursor-text"
          }`}
          title={item.is_checked ? "" : "Clique duplo para editar"}
        >
          {item.text}
        </span>
      )}

      <button
        onClick={() => onDelete(item.id)}
        className="opacity-0 group-hover:opacity-100 flex-shrink-0 p-1 rounded text-zinc-700 hover:text-red-400 transition-all"
        title="Remover"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
