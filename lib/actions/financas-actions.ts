"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { CreditCard, CardPurchase, CreditCardWithPurchases } from "@/types/database";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Returns the billing month/year a purchase falls into, given the card's due_day.
 *  Purchases made AFTER the best_purchase_day close the current bill and go to next month. */
function getBillingMonth(purchaseDate: string, bestPurchaseDay: number): { month: number; year: number } {
  const [y, m, d] = purchaseDate.split("-").map(Number);
  if (d > bestPurchaseDay) {
    // Goes to next month's bill
    const next = new Date(y, m, 1); // JS months are 0-indexed, so m = next month
    return { month: next.getMonth() + 1, year: next.getFullYear() };
  }
  return { month: m, year: y };
}

/** All installment month/year pairs for a purchase */
function getInstallmentMonths(
  purchaseDate: string,
  bestPurchaseDay: number,
  installmentsCount: number
): { month: number; year: number }[] {
  const first = getBillingMonth(purchaseDate, bestPurchaseDay);
  const result: { month: number; year: number }[] = [];
  for (let i = 0; i < installmentsCount; i++) {
    const date = new Date(first.year, first.month - 1 + i, 1);
    result.push({ month: date.getMonth() + 1, year: date.getFullYear() });
  }
  return result;
}

// ─── Credit Cards ─────────────────────────────────────────────────────────────

export async function getCreditCards(): Promise<CreditCard[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("credit_cards")
    .select("*")
    .order("created_at", { ascending: true });
  return data ?? [];
}

export async function getCreditCardWithPurchases(
  cardId: string,
  month: number,
  year: number
): Promise<CreditCardWithPurchases | null> {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: card } = await db
    .from("credit_cards")
    .select("*")
    .eq("id", cardId)
    .single();

  if (!card) return null;

  // Fetch all purchases for this card
  const { data: allPurchases } = await db
    .from("card_purchases")
    .select("*")
    .eq("card_id", cardId)
    .order("purchase_date", { ascending: false });

  // Filter purchases that appear in the requested billing month
  const purchases: CardPurchase[] = (allPurchases ?? []).filter((p: CardPurchase) => {
    const months = getInstallmentMonths(p.purchase_date, card.best_purchase_day, p.installments_count);
    return months.some((bm) => bm.month === month && bm.year === year);
  });

  return { ...card, purchases };
}

export async function createCreditCard(data: {
  name: string;
  limit_amount: number;
  best_purchase_day: number;
  due_day: number;
  color: string;
}) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("credit_cards").insert(data);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function updateCreditCard(
  id: string,
  data: Partial<{
    name: string;
    limit_amount: number;
    best_purchase_day: number;
    due_day: number;
    color: string;
  }>
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("credit_cards").update(data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function deleteCreditCard(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("credit_cards").delete().eq("id", id);
  revalidatePath("/financas");
  return { success: true };
}

// ─── Card Purchases ───────────────────────────────────────────────────────────

export async function createCardPurchase(data: {
  card_id: string;
  name: string;
  place?: string;
  category: string;
  total_amount: number;
  is_installment: boolean;
  installments_count: number;
  installment_amount: number;
  purchase_date: string;
}) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("card_purchases").insert(data);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function deleteCardPurchase(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("card_purchases").delete().eq("id", id);
  revalidatePath("/financas");
  return { success: true };
}

// ─── Bank Accounts ────────────────────────────────────────────────────────────

export async function getBankAccounts() {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("bank_accounts")
    .select("*")
    .order("created_at", { ascending: true });
  return (data ?? []) as import("@/types/database").BankAccount[];
}

export async function createBankAccount(data: {
  name: string;
  bank_name: string;
  checking_balance: number;
  investment_balance: number;
  color: string;
}) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("bank_accounts").insert(data);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function updateBankAccount(
  id: string,
  data: Partial<{
    name: string;
    bank_name: string;
    checking_balance: number;
    investment_balance: number;
    color: string;
  }>
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("bank_accounts").update(data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function deleteBankAccount(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("bank_accounts").delete().eq("id", id);
  revalidatePath("/financas");
  return { success: true };
}

export async function getBankTransactions(accountId: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("bank_transactions")
    .select("*")
    .eq("account_id", accountId)
    .order("date", { ascending: false })
    .limit(50);
  return (data ?? []) as import("@/types/database").BankTransaction[];
}

export async function createBankTransaction(data: {
  account_id: string;
  type: "in" | "out";
  amount: number;
  description: string;
  date: string;
}) {
  const supabase = await createClient();
  const db = supabase as any;

  const { error: txError } = await db.from("bank_transactions").insert(data);
  if (txError) return { error: txError.message };

  // Update checking_balance
  const { data: account } = await db
    .from("bank_accounts")
    .select("checking_balance")
    .eq("id", data.account_id)
    .single();

  if (account) {
    const delta = data.type === "in" ? data.amount : -data.amount;
    await db
      .from("bank_accounts")
      .update({ checking_balance: Number(account.checking_balance) + delta })
      .eq("id", data.account_id);
  }

  revalidatePath("/financas");
  return { success: true };
}

export async function deleteBankTransaction(id: string, accountId: string, type: "in" | "out", amount: number) {
  const supabase = await createClient();
  const db = supabase as any;

  await db.from("bank_transactions").delete().eq("id", id);

  // Reverse the balance effect
  const { data: account } = await db
    .from("bank_accounts")
    .select("checking_balance")
    .eq("id", accountId)
    .single();

  if (account) {
    const delta = type === "in" ? -amount : amount;
    await db
      .from("bank_accounts")
      .update({ checking_balance: Number(account.checking_balance) + delta })
      .eq("id", accountId);
  }

  revalidatePath("/financas");
  return { success: true };
}

/** Total amount billed for a card in a given month (sum of installment_amount for each matching purchase) */
export async function getCardMonthTotal(cardId: string, month: number, year: number): Promise<number> {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: card } = await db.from("credit_cards").select("best_purchase_day").eq("id", cardId).single();
  if (!card) return 0;

  const { data: purchases } = await db.from("card_purchases").select("*").eq("card_id", cardId);
  if (!purchases) return 0;

  return (purchases as CardPurchase[])
    .filter((p) => {
      const months = getInstallmentMonths(p.purchase_date, card.best_purchase_day, p.installments_count);
      return months.some((bm) => bm.month === month && bm.year === year);
    })
    .reduce((sum, p) => sum + Number(p.installment_amount), 0);
}
