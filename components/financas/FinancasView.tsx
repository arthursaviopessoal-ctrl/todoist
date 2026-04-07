"use client";

import { useState } from "react";
import { LayoutDashboard, CreditCard, Landmark, FileText, TrendingUp, CalendarDays } from "lucide-react";
import { HomeTab } from "./HomeTab";
import { CartoesTab } from "./CartoesTab";
import { ContasTab } from "./ContasTab";
import { FaturasTab } from "./FaturasTab";
import { TimelineTab } from "./TimelineTab";
import { DailyTab } from "./DailyTab";
import { FinancasChat } from "./FinancasChat";
import type { CreditCard as CreditCardType, BankAccount } from "@/types/database";

type Tab = "home" | "cartoes" | "contas" | "faturas" | "diario" | "timeline";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "home", label: "Visão Geral", icon: LayoutDashboard },
  { id: "cartoes", label: "Cartões", icon: CreditCard },
  { id: "contas", label: "Contas Bancárias", icon: Landmark },
  { id: "faturas", label: "Contas a Vencer", icon: FileText },
  { id: "diario", label: "Diário", icon: CalendarDays },
  { id: "timeline", label: "Linha do Tempo", icon: TrendingUp },
];

interface FinancasViewProps {
  cards: CreditCardType[];
  accounts: BankAccount[];
}

export function FinancasView({ cards, accounts }: FinancasViewProps) {
  const [activeTab, setActiveTab] = useState<Tab>("home");

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-zinc-800 px-6 py-4">
        <h2 className="text-lg font-semibold text-zinc-100">Finanças</h2>
        <p className="text-sm text-zinc-500">Controle financeiro pessoal</p>
      </div>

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

      {activeTab === "home" ? (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6">
            <HomeTab />
          </div>
          <div className="hidden lg:flex w-72 xl:w-80 flex-shrink-0 border-l border-zinc-800 p-3">
            <FinancasChat />
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "cartoes" && <CartoesTab cards={cards} />}
          {activeTab === "contas" && <ContasTab accounts={accounts} />}
          {activeTab === "faturas" && <FaturasTab accounts={accounts} cards={cards} />}
          {activeTab === "diario" && <DailyTab />}
          {activeTab === "timeline" && <TimelineTab />}
        </div>
      )}
    </div>
  );
}
