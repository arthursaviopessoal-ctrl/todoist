import { getCreditCards } from "@/lib/actions/financas-actions";
import { FinancasView } from "@/components/financas/FinancasView";

export default async function FinancasPage() {
  const cards = await getCreditCards();

  return (
    <div className="h-full">
      <FinancasView cards={cards} />
    </div>
  );
}
