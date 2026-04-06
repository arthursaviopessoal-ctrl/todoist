"use client";

import { useState } from "react";
import { CreditCard, Landmark, FileText, TrendingUp } from "lucide-react";

type Tab = "cartoes" | "contas" | "faturas" | "timeline";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "cartoes", label: "Cartões", icon: CreditCard },
  { id: "contas", label: "Contas Bancárias", icon: Landmark },
  { id: "faturas", label: "Contas a Vencer", icon: FileText },
  { id: "timeline", label: "Linha do Tempo", icon: TrendingUp },
];

export function FinancasView() {
  const [activeTab, setActiveTab] = useState<Tab>("cartoes");

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <h2 className="text-lg font-semibold text-zinc-100">Finanças</h2>
        <p className="text-sm text-zinc-500">Controle financeiro pessoal</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-zinc-800 px-6">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={[
              "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors",
              activeTab === id
                ? "border-emerald-500 text-emerald-400"
                : "border-transparent text-zinc-500 hover:text-zinc-300",
            ].join(" ")}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === "cartoes" && <CartoesTab />}
        {activeTab === "contas" && <ContasTab />}
        {activeTab === "faturas" && <FaturasTab />}
        {activeTab === "timeline" && <TimelineTabs />}
      </div>
    </div>
  );
}

function CartoesTab() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <CreditCard className="h-10 w-10 text-zinc-700 mb-3" />
      <p className="text-zinc-400 font-medium">Cartões de crédito</p>
      <p className="text-sm text-zinc-600 mt-1">Em breve — Fase 2</p>
    </div>
  );
}

function ContasTab() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <Landmark className="h-10 w-10 text-zinc-700 mb-3" />
      <p className="text-zinc-400 font-medium">Contas bancárias</p>
      <p className="text-sm text-zinc-600 mt-1">Em breve — Fase 3</p>
    </div>
  );
}

function FaturasTab() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <FileText className="h-10 w-10 text-zinc-700 mb-3" />
      <p className="text-zinc-400 font-medium">Contas a vencer</p>
      <p className="text-sm text-zinc-600 mt-1">Em breve — Fase 4</p>
    </div>
  );
}

function TimelineTabs() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <TrendingUp className="h-10 w-10 text-zinc-700 mb-3" />
      <p className="text-zinc-400 font-medium">Linha do tempo de gastos</p>
      <p className="text-sm text-zinc-600 mt-1">Em breve — Fase 5</p>
    </div>
  );
}
