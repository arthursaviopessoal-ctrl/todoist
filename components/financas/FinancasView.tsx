"use client";

import { useState } from "react";
import { CreditCard, Landmark, FileText, TrendingUp } from "lucide-react";
import { CartoesTab } from "./CartoesTab";
import { ContasTab } from "./ContasTab";
import { FaturasTab } from "./FaturasTab";
import type { CreditCard as CreditCardType, BankAccount } from "@/types/database";

type Tab = "cartoes" | "contas" | "faturas" | "timeline";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "cartoes", label: "Cartões", icon: CreditCard },
  { id: "contas", label: "Contas Bancárias", icon: Landmark },
  { id: "faturas", label: "Contas a Vencer", icon: FileText },
  { id: "timeline", label: "Linha do Tempo", icon: TrendingUp },
];

interface FinancasViewProps {
  cards: CreditCardType[];
  accounts: BankAccount[];
}

export function FinancasView({ cards, accounts }: FinancasViewProps) {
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
        {activeTab === "cartoes" && <CartoesTab cards={cards} />}
        {activeTab === "contas" && <ContasTab accounts={accounts} />}
        {activeTab === "faturas" && <FaturasTab accounts={accounts} cards={cards} />}
        {activeTab === "timeline" && <PlaceholderTab icon={TrendingUp} label="Linha do tempo de gastos" phase={5} />}
      </div>
    </div>
  );
}

function PlaceholderTab({ icon: Icon, label, phase }: { icon: React.ElementType; label: string; phase: number }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <Icon className="h-10 w-10 text-zinc-700 mb-3" />
      <p className="text-zinc-400 font-medium">{label}</p>
      <p className="text-sm text-zinc-600 mt-1">Em breve — Fase {phase}</p>
    </div>
  );
}
