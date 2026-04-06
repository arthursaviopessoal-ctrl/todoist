import { getCreditCards, getBankAccounts } from "@/lib/actions/financas-actions";
import { FinancasView } from "@/components/financas/FinancasView";

export default async function FinancasPage() {
  const [cards, accounts] = await Promise.all([
    getCreditCards(),
    getBankAccounts(),
  ]);

  return (
    <div className="h-full">
      <FinancasView cards={cards} accounts={accounts} />
    </div>
  );
}
