"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { CreditCard, CardPurchase, CreditCardWithPurchases, Bill, BillPayment, BillWithPayments, BankAccount } from "@/types/database";
import { DEFAULT_CATEGORIES, RECURRENCE_LABELS as RECURRENCE_LABELS_CONST } from "@/lib/financas-constants";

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
  is_recurring: boolean;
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

export async function updateCardPurchase(
  id: string,
  data: Partial<{
    name: string;
    place: string | null;
    category: string;
    total_amount: number;
    is_installment: boolean;
    is_recurring: boolean;
    installments_count: number;
    installment_amount: number;
    purchase_date: string;
  }>
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("card_purchases").update(data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

/** Fix installment_amount for all purchases where it was incorrectly stored */
export async function fixInstallmentAmounts(): Promise<{ fixed: number }> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: purchases } = await db
    .from("card_purchases")
    .select("id, total_amount, installments_count, installment_amount, is_installment, is_recurring");
  if (!purchases) return { fixed: 0 };

  let fixed = 0;
  for (const p of purchases) {
    let expectedAmount: number;
    if (p.is_recurring) {
      // Recurring purchases charge the full amount every month
      expectedAmount = Number(p.total_amount);
    } else {
      expectedAmount = Number(p.total_amount) / Math.max(Number(p.installments_count), 1);
    }
    const actualAmount = Number(p.installment_amount);
    if (Math.abs(actualAmount - expectedAmount) > 0.01) {
      await db.from("card_purchases").update({ installment_amount: expectedAmount }).eq("id", p.id);
      fixed++;
    }
  }

  revalidatePath("/financas");
  return { fixed };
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
  category?: string;
}) {
  const supabase = await createClient();
  const db = supabase as any;

  const { error: txError } = await db.from("bank_transactions").insert(data);
  if (txError) return { error: txError.message };

  // Atomic balance update — no race condition
  const delta = data.type === "in" ? data.amount : -data.amount;
  await db.rpc("adjust_checking_balance", { p_account_id: data.account_id, p_delta: delta });

  revalidatePath("/financas");
  return { success: true };
}

export async function deleteBankTransaction(id: string, accountId: string, type: "in" | "out", amount: number) {
  const supabase = await createClient();
  const db = supabase as any;

  await db.from("bank_transactions").delete().eq("id", id);

  // Reverse atomically
  const delta = type === "in" ? -amount : amount;
  await db.rpc("adjust_checking_balance", { p_account_id: accountId, p_delta: delta });

  revalidatePath("/financas");
  return { success: true };
}

// ─── Recurring Bank Transactions ─────────────────────────────────────────────

export interface RecurringBankTransaction {
  id: string;
  account_id: string;
  type: "in" | "out";
  amount: number;
  description: string;
  day_of_month: number;
  recurrence: "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual";
  is_active: boolean;
  created_at: string;
}


export async function getRecurringTransactions(accountId: string): Promise<RecurringBankTransaction[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("recurring_bank_transactions")
    .select("*")
    .eq("account_id", accountId)
    .eq("is_active", true)
    .order("day_of_month", { ascending: true });
  return data ?? [];
}

export async function createRecurringTransaction(data: {
  account_id: string;
  type: "in" | "out";
  amount: number;
  description: string;
  day_of_month: number;
  recurrence: RecurringBankTransaction["recurrence"];
}) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("recurring_bank_transactions").insert(data);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function deleteRecurringTransaction(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("recurring_bank_transactions").update({ is_active: false }).eq("id", id);
  revalidatePath("/financas");
  return { success: true };
}

/** Check if a recurring transaction should fire on a given date */
function recurringDueOn(rec: RecurringBankTransaction, date: Date): boolean {
  if (date.getDate() !== rec.day_of_month) return false;

  // Don't process before creation date
  const created = new Date(rec.created_at);
  if (date < created) return false;

  const intervals: Record<RecurringBankTransaction["recurrence"], number> = {
    monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, annual: 12,
  };
  const interval = intervals[rec.recurrence] ?? 1;
  const monthsElapsed =
    (date.getFullYear() - created.getFullYear()) * 12 +
    (date.getMonth() - created.getMonth());
  return monthsElapsed % interval === 0;
}

/**
 * Process recurring bank transactions that are due today.
 * Safe to call multiple times — idempotent via last_processed_date.
 */
export async function processRecurringTransactions(accountId: string): Promise<number> {
  const supabase = await createClient();
  const db = supabase as any;

  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  const { data: recs } = await db
    .from("recurring_bank_transactions")
    .select("*")
    .eq("account_id", accountId)
    .eq("is_active", true);

  if (!recs || recs.length === 0) return 0;

  let processed = 0;
  for (const rec of recs as (RecurringBankTransaction & { last_processed_date: string | null })[]) {
    // Skip if already processed today
    if (rec.last_processed_date === todayStr) continue;

    // Check if due today
    if (!recurringDueOn(rec, today)) continue;

    // Create the transaction
    const { error } = await db.from("bank_transactions").insert({
      account_id: rec.account_id,
      type: rec.type,
      amount: rec.amount,
      description: rec.description,
      date: todayStr,
    });

    if (error) continue;

    // Atomic balance update
    const delta = rec.type === "in" ? rec.amount : -rec.amount;
    await db.rpc("adjust_checking_balance", { p_account_id: rec.account_id, p_delta: delta });

    // Mark as processed
    await db
      .from("recurring_bank_transactions")
      .update({ last_processed_date: todayStr })
      .eq("id", rec.id);

    processed++;
  }

  if (processed > 0) revalidatePath("/financas");
  return processed;
}

/** Move money between checking_balance and investment_balance within the same account */
export async function transferBalance(
  accountId: string,
  amount: number,
  direction: "to_investment" | "from_investment"
) {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: account } = await db
    .from("bank_accounts")
    .select("checking_balance, investment_balance")
    .eq("id", accountId)
    .single();

  if (!account) return { error: "Conta não encontrada" };

  const checking = Number(account.checking_balance);
  const investment = Number(account.investment_balance);

  if (direction === "to_investment") {
    if (checking < amount) return { error: "Saldo insuficiente na conta corrente" };
    await db.from("bank_accounts").update({
      checking_balance: checking - amount,
      investment_balance: investment + amount,
    }).eq("id", accountId);
  } else {
    if (investment < amount) return { error: "Saldo insuficiente em investimentos" };
    await db.from("bank_accounts").update({
      checking_balance: checking + amount,
      investment_balance: investment - amount,
    }).eq("id", accountId);
  }

  revalidatePath("/financas");
  return { success: true };
}

/** Transfer checking balance between two different bank accounts. Net effect on total is zero. */
export async function transferBetweenAccounts(
  fromAccountId: string,
  toAccountId: string,
  amount: number,
  description: string,
  date: string,
) {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: fromAcc } = await db
    .from("bank_accounts")
    .select("checking_balance")
    .eq("id", fromAccountId)
    .single();

  if (!fromAcc) return { error: "Conta de origem não encontrada" };
  if (Number(fromAcc.checking_balance) < amount) return { error: "Saldo insuficiente na conta de origem" };

  const desc = description.trim() || "Transferência entre contas";

  // Insert both transactions (out + in) — no balance adjustment needed via RPC because
  // we call adjust_checking_balance manually for each with opposite deltas
  const [outRes, inRes] = await Promise.all([
    db.from("bank_transactions").insert({
      account_id: fromAccountId,
      type: "out",
      amount,
      description: desc,
      date,
      category: "sem_categoria",
    }),
    db.from("bank_transactions").insert({
      account_id: toAccountId,
      type: "in",
      amount,
      description: desc,
      date,
      category: "sem_categoria",
    }),
  ]);

  if (outRes.error) return { error: outRes.error.message };
  if (inRes.error) return { error: inRes.error.message };

  // Adjust balances atomically — one decreases, one increases, net = zero
  await Promise.all([
    db.rpc("adjust_checking_balance", { p_account_id: fromAccountId, p_delta: -amount }),
    db.rpc("adjust_checking_balance", { p_account_id: toAccountId,   p_delta: +amount }),
  ]);

  revalidatePath("/financas");
  return { success: true };
}

/**
 * Total outstanding balance for a card = sum of remaining installments across all purchases.
 * This is what counts against the credit limit.
 *
 * For each purchase:
 *  - Non-installment: full total_amount if not yet billed (purchase billing month >= current month)
 *  - Installment: remaining_installments * installment_amount
 *    remaining = total_installments - installments already billed before current month
 */
export async function getCardOutstandingBalance(cardId: string): Promise<number> {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: card } = await db
    .from("credit_cards")
    .select("best_purchase_day")
    .eq("id", cardId)
    .single();

  if (!card) return 0;

  const { data: purchases } = await db
    .from("card_purchases")
    .select("*")
    .eq("card_id", cardId);

  if (!purchases) return 0;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  return (purchases as CardPurchase[]).reduce((sum, p) => {
    // Recurring purchases (subscriptions) don't consume the limit
    if (p.is_recurring) return sum;

    const firstBilling = getBillingMonth(p.purchase_date, card.best_purchase_day);

    const elapsed =
      (currentYear - firstBilling.year) * 12 + (currentMonth - firstBilling.month);

    const alreadyBilled = Math.max(0, Math.min(elapsed, p.installments_count));
    const remaining = p.installments_count - alreadyBilled;

    return sum + remaining * Number(p.installment_amount);
  }, 0);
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

// ─── Bills ────────────────────────────────────────────────────────────────────

/** Check if a bill appears in the given month based on its recurrence and creation date */
function billAppearsInMonth(bill: Bill, month: number, year: number): boolean {
  const created = new Date(bill.created_at);
  const createdMonth = created.getMonth() + 1;
  const createdYear = created.getFullYear();

  // Bill shouldn't appear before its creation month
  if (year < createdYear || (year === createdYear && month < createdMonth)) return false;

  if (bill.recurrence === "once") {
    return month === createdMonth && year === createdYear;
  }

  const intervals: Record<string, number> = {
    monthly: 1,
    bimonthly: 2,
    quarterly: 3,
    semiannual: 6,
    annual: 12,
  };

  const interval = intervals[bill.recurrence] ?? 1;
  const totalMonthsFromCreation = (year - createdYear) * 12 + (month - createdMonth);
  return totalMonthsFromCreation % interval === 0;
}

export async function getBillsForMonth(month: number, year: number): Promise<BillWithPayments[]> {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: bills } = await db
    .from("bills")
    .select("*, card:credit_cards(*)")
    .eq("is_active", true)
    .order("due_day", { ascending: true });

  if (!bills) return [];

  const filtered = (bills as (Bill & { card: CreditCard | null })[]).filter((b) =>
    billAppearsInMonth(b, month, year)
  );

  if (filtered.length === 0) return [];

  const { data: payments } = await db
    .from("bill_payments")
    .select("*")
    .in("bill_id", filtered.map((b) => b.id))
    .eq("month", month)
    .eq("year", year);

  const paymentMap = new Map<string, BillPayment>(
    (payments ?? []).map((p: BillPayment) => [p.bill_id, p])
  );

  return filtered.map((bill) => ({
    ...bill,
    payments: paymentMap.has(bill.id) ? [paymentMap.get(bill.id)!] : [],
  }));
}

export async function createBill(data: {
  name: string;
  category: string;
  amount: number;
  due_day: number;
  recurrence: Bill["recurrence"];
  card_id?: string | null;
}) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("bills").insert(data);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function updateBill(
  id: string,
  data: Partial<{
    name: string;
    category: string;
    amount: number;
    due_day: number;
    recurrence: Bill["recurrence"];
  }>
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("bills").update(data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/financas");
  return { success: true };
}

export async function deleteBill(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("bills").delete().eq("id", id);
  revalidatePath("/financas");
  return { success: true };
}

export async function payBill(data: {
  bill_id: string;
  month: number;
  year: number;
  amount_paid: number;
  account_id: string | null;
  bill_name: string;
}) {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: payment, error } = await db
    .from("bill_payments")
    .upsert({
      bill_id: data.bill_id,
      month: data.month,
      year: data.year,
      is_paid: true,
      paid_date: new Date().toISOString().slice(0, 10),
      account_id: data.account_id,
      amount_paid: data.amount_paid,
    }, { onConflict: "bill_id,month,year" })
    .select()
    .single();

  if (error) return { error: error.message };

  // Only debit if an account was selected
  if (data.account_id) {
    const { data: account } = await db
      .from("bank_accounts")
      .select("checking_balance")
      .eq("id", data.account_id)
      .single();

    if (account) {
      await db.from("bank_accounts").update({
        checking_balance: Number(account.checking_balance) - data.amount_paid,
      }).eq("id", data.account_id);

      await db.from("bank_transactions").insert({
        account_id: data.account_id,
        type: "out",
        amount: data.amount_paid,
        description: `Pagamento: ${data.bill_name}`,
        date: new Date().toISOString().slice(0, 10),
        bill_payment_id: payment.id,
      });
    }
  }

  revalidatePath("/financas");
  return { success: true };
}

export async function unpayBill(billId: string, month: number, year: number) {
  const supabase = await createClient();
  const db = supabase as any;

  // Find payment and reverse bank transaction
  const { data: payment } = await db
    .from("bill_payments")
    .select("*, bank_transactions(*)")
    .eq("bill_id", billId)
    .eq("month", month)
    .eq("year", year)
    .single();

  if (payment?.account_id && payment?.amount_paid) {
    const { data: account } = await db
      .from("bank_accounts")
      .select("checking_balance")
      .eq("id", payment.account_id)
      .single();

    if (account) {
      await db.from("bank_accounts").update({
        checking_balance: Number(account.checking_balance) + Number(payment.amount_paid),
      }).eq("id", payment.account_id);
    }

    await db.from("bank_transactions").delete().eq("bill_payment_id", payment.id);
  }

  await db.from("bill_payments")
    .update({ is_paid: false, paid_date: null, account_id: null, amount_paid: null })
    .eq("bill_id", billId)
    .eq("month", month)
    .eq("year", year);

  revalidatePath("/financas");
  return { success: true };
}

// ─── Pay Card Bill ────────────────────────────────────────────────────────────

function advanceDateOneMonth(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const lastDay = new Date(y, m + 1, 0).getDate(); // last day of next month
  const newDay = Math.min(d, lastDay);
  const next = new Date(y, m, newDay); // m is 1-based → 0-indexed = next month
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
}

export async function payCardBill(
  cardId: string,
  month: number,
  year: number,
  accountId: string | null,
  amountPaid: number
): Promise<{ success?: boolean; error?: string; processed?: number }> {
  const supabase = await createClient();
  const db = supabase as any;

  // Fetch card for best_purchase_day
  const { data: card } = await db.from("credit_cards").select("best_purchase_day").eq("id", cardId).single();
  if (!card) return { error: "Cartão não encontrado" };

  // Fetch all purchases for this card
  const { data: allPurchases } = await db.from("card_purchases").select("*").eq("card_id", cardId);
  if (!allPurchases) return { error: "Erro ao buscar compras" };

  // Filter purchases that appear in requested billing month
  const monthPurchases: CardPurchase[] = (allPurchases as CardPurchase[]).filter((p) => {
    const months = getInstallmentMonths(p.purchase_date, card.best_purchase_day, p.installments_count);
    return months.some((bm) => bm.month === month && bm.year === year);
  });

  let processed = 0;
  for (const p of monthPurchases) {
    if (p.is_recurring) {
      // Recurring: leave it — will reappear next month automatically
      continue;
    }
    if (p.is_installment && p.installments_count > 1) {
      // Installment with remaining parcelas: advance date by 1 month, decrement count
      const newDate = advanceDateOneMonth(p.purchase_date);
      const newCount = p.installments_count - 1;
      await db.from("card_purchases").update({
        purchase_date: newDate,
        installments_count: newCount,
        total_amount: Number(p.total_amount) - Number(p.installment_amount),
      }).eq("id", p.id);
    } else {
      // One-time purchase or last installment: delete
      await db.from("card_purchases").delete().eq("id", p.id);
    }
    processed++;
  }

  // Debit account if provided
  if (accountId && amountPaid > 0) {
    const { data: account } = await db.from("bank_accounts").select("checking_balance").eq("id", accountId).single();
    if (account) {
      await db.from("bank_accounts").update({
        checking_balance: Number(account.checking_balance) - amountPaid,
      }).eq("id", accountId);

      const { data: cardData } = await db.from("credit_cards").select("name").eq("id", cardId).single();
      await db.from("bank_transactions").insert({
        account_id: accountId,
        type: "out",
        amount: amountPaid,
        description: `Fatura ${cardData?.name ?? "cartão"} ${month.toString().padStart(2, "0")}/${year}`,
        date: new Date().toISOString().slice(0, 10),
        category: "cartao",
      });
    }
  }

  revalidatePath("/financas");
  return { success: true, processed };
}

// ─── Home Data ────────────────────────────────────────────────────────────────

export interface FinancasHomeData {
  totalChecking: number;
  totalInvestment: number;
  monthlyCardTotal: number;
  monthlyBillTotal: number;
  unpaidBills: BillWithPayments[];
  recentPurchases: (CardPurchase & { card_name: string; card_color: string })[];
  categoryBreakdown: { category: string; label: string; amount: number }[];
}

export async function getFinancasHomeData(): Promise<FinancasHomeData> {
  const supabase = await createClient();
  const db = supabase as any;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const monthStart = `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`;
  const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
  const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
  const monthEnd = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;

  const [
    { data: accounts },
    { data: allCards },
    { data: allPurchases },
    { data: allBills },
    { data: allPayments },
    { data: debitTxns },
  ] = await Promise.all([
    db.from("bank_accounts").select("checking_balance, investment_balance"),
    db.from("credit_cards").select("id, name, color, best_purchase_day"),
    db.from("card_purchases").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("bills").select("*, credit_cards(id, name, color)").eq("is_active", true),
    db.from("bill_payments").select("*").eq("month", currentMonth).eq("year", currentYear),
    db.from("bank_transactions")
      .select("category, amount")
      .eq("type", "out")
      .gte("date", monthStart)
      .lt("date", monthEnd),
  ]);

  const totalChecking = (accounts ?? []).reduce((s: number, a: any) => s + Number(a.checking_balance), 0);
  const totalInvestment = (accounts ?? []).reduce((s: number, a: any) => s + Number(a.investment_balance), 0);

  // Card total for current month
  const cards: any[] = allCards ?? [];
  const purchases: CardPurchase[] = allPurchases ?? [];
  const cardBestDayMap = new Map(cards.map((c: any) => [c.id, c.best_purchase_day]));

  const monthlyCardTotal = purchases.reduce((sum, p) => {
    const bestDay = cardBestDayMap.get(p.card_id) ?? 10;
    const months = getInstallmentMonths(p.purchase_date, bestDay, p.installments_count);
    const inMonth = months.some((bm) => bm.month === currentMonth && bm.year === currentYear);
    return inMonth ? sum + Number(p.installment_amount) : sum;
  }, 0);

  // Bills for current month
  const bills: any[] = (allBills ?? []).filter((b: any) => billAppearsInMonth(b, currentMonth, currentYear));
  const payments: BillPayment[] = allPayments ?? [];

  const monthlyBillTotal = bills.reduce((sum: number, b: any) => sum + Number(b.amount), 0);

  const unpaidBills: BillWithPayments[] = bills
    .map((b: any) => {
      const payment = payments.find((p) => p.bill_id === b.id) ?? null;
      const card = b.credit_cards ?? null;
      return {
        ...b,
        card,
        payments: payment ? [payment] : [],
      };
    })
    .filter((b: any) => {
      const p = b.payments[0];
      return !p || !p.is_paid;
    });

  // Last 5 purchases with card info
  const cardMap = new Map(cards.map((c: any) => [c.id, c]));
  const recentPurchases = purchases.slice(0, 5).map((p) => {
    const card = cardMap.get(p.card_id) as any;
    return {
      ...p,
      card_name: card?.name ?? "Cartão",
      card_color: card?.color ?? "#10b981",
    };
  });

  // Category breakdown: card purchases + bills this month
  const { data: userCatsRaw } = await db.from("user_categories").select("key, label");
  const userCatMap = new Map<string, string>((userCatsRaw ?? []).map((c: any) => [c.key, c.label]));
  const DEFAULT_CAT_LABELS: Record<string, string> = {
    supermercado: "Supermercado", casa: "Casa", carro: "Carro", lazer: "Lazer",
    saude: "Saúde", educacao: "Educação", restaurante: "Restaurante",
    transporte: "Transporte", assinatura: "Assinatura", trabalho: "Trabalho", outro: "Outro",
  };
  function getCatLabel(key: string) {
    return userCatMap.get(key) ?? DEFAULT_CAT_LABELS[key] ?? key;
  }

  const catTotals = new Map<string, number>();
  for (const p of purchases) {
    const bestDay = cardBestDayMap.get(p.card_id) ?? 10;
    const months = getInstallmentMonths(p.purchase_date, bestDay, p.installments_count);
    if (months.some((bm) => bm.month === currentMonth && bm.year === currentYear)) {
      catTotals.set(p.category, (catTotals.get(p.category) ?? 0) + Number(p.installment_amount));
    }
  }
  for (const b of bills) {
    catTotals.set(b.category, (catTotals.get(b.category) ?? 0) + Number(b.amount));
  }
  // Débitos bancários do mês com categoria
  for (const tx of (debitTxns ?? [])) {
    const cat = tx.category ?? "outro";
    catTotals.set(cat, (catTotals.get(cat) ?? 0) + Number(tx.amount));
  }
  const categoryBreakdown = Array.from(catTotals.entries())
    .filter(([category]) => category !== "sem_categoria")
    .map(([category, amount]) => ({ category, label: getCatLabel(category), amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalChecking,
    totalInvestment,
    monthlyCardTotal,
    monthlyBillTotal,
    unpaidBills,
    recentPurchases,
    categoryBreakdown,
  };
}

// ─── User Categories ──────────────────────────────────────────────────────────

export type UserCategory = { key: string; label: string; isCustom: boolean };

export async function getAllCategories(): Promise<UserCategory[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db.from("user_categories").select("key, label");
  const overrides = new Map<string, string>((data ?? []).map((c: any) => [c.key, c.label]));
  const defaultKeys = new Set(DEFAULT_CATEGORIES.map((c) => c.key));

  const merged: UserCategory[] = DEFAULT_CATEGORIES.map((c) => ({
    key: c.key,
    label: overrides.get(c.key) ?? c.label,
    isCustom: false,
  }));

  // Add custom (non-default) categories from user_categories
  for (const { key, label } of (data ?? [])) {
    if (!defaultKeys.has(key)) {
      merged.push({ key, label, isCustom: true });
    }
  }

  return merged;
}

export async function upsertUserCategory(key: string, label: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: existing } = await db.from("user_categories").select("id").eq("key", key).maybeSingle();
  if (existing) {
    await db.from("user_categories").update({ label }).eq("key", key);
  } else {
    await db.from("user_categories").insert({ key, label });
  }
  revalidatePath("/financas");
  return { success: true };
}

export async function deleteUserCategory(key: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("user_categories").delete().eq("key", key);
  revalidatePath("/financas");
  return { success: true };
}

// ─── Daily Data ───────────────────────────────────────────────────────────────

export interface DailyEntryItem {
  description: string;
  amount: number;
  isPending: boolean;
}

export interface DailyRow {
  day: number;
  month: number;
  year: number;
  date: string;
  isToday: boolean;
  isFuture: boolean;
  entries: DailyEntryItem[];
  exits: DailyEntryItem[];
  totalEntries: number;
  totalExits: number;
  balance: number;
  dailyRate: number | null;
}

export async function getDailyData(
  startMonth: number,
  startYear: number,
  monthCount = 1,
): Promise<{ rows: DailyRow[]; startBalance: number }> {
  const supabase = await createClient();
  const db = supabase as any;

  const now = new Date();
  const today = now.getDate();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const todayStr = now.toISOString().slice(0, 10);

  const pad = (n: number) => String(n).padStart(2, "0");

  // Compute overall date range
  const lastMonthDate = new Date(startYear, startMonth - 1 + monthCount - 1, 1);
  const lastM = lastMonthDate.getMonth() + 1;
  const lastY = lastMonthDate.getFullYear();
  const lastDay = new Date(lastY, lastM, 0).getDate();
  const rangeStart = `${startYear}-${pad(startMonth)}-01`;
  const rangeEnd = `${lastY}-${pad(lastM)}-${pad(lastDay)}`;

  const [
    { data: accounts },
    { data: allTxnsRaw },
    { data: txnsFromStartRaw },
    { data: allBillsRaw },
    { data: allBillPaymentsRaw },
    { data: recurringRaw },
    { data: allPurchasesRaw },
    { data: allCardsRaw },
  ] = await Promise.all([
    db.from("bank_accounts").select("id, checking_balance"),
    db.from("bank_transactions")
      .select("id, type, amount, description, date, bill_payment_id")
      .gte("date", rangeStart).lte("date", rangeEnd)
      .order("date", { ascending: true }),
    db.from("bank_transactions")
      .select("type, amount")
      .gte("date", rangeStart).lte("date", todayStr),
    db.from("bills").select("*").eq("is_active", true),
    db.from("bill_payments").select("*"),
    db.from("recurring_bank_transactions").select("*").eq("is_active", true),
    db.from("card_purchases").select("*"),
    db.from("credit_cards").select("id, best_purchase_day"),
  ]);

  const currentBalance = (accounts ?? []).reduce((s: number, a: any) => s + Number(a.checking_balance), 0);

  // StartBalance: reverse transactions from rangeStart to today
  const fromStart: any[] = txnsFromStartRaw ?? [];
  const totalInFromStart = fromStart.filter((t) => t.type === "in").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const totalOutFromStart = fromStart.filter((t) => t.type === "out").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const startBalance = currentBalance - totalInFromStart + totalOutFromStart;

  const allTxns: any[] = allTxnsRaw ?? [];
  const allBills: any[] = allBillsRaw ?? [];
  const allBillPayments: any[] = allBillPaymentsRaw ?? [];
  const recurringTxns: (RecurringBankTransaction & { last_processed_date: string | null })[] = recurringRaw ?? [];
  const purchases: CardPurchase[] = allPurchasesRaw ?? [];
  const cards: any[] = allCardsRaw ?? [];
  const cardBestDayMap = new Map(cards.map((c: any) => [c.id, c.best_purchase_day]));

  // Cache card monthly totals
  const cardMonthCache = new Map<string, number>();
  function cardMonthTotal(cardId: string, m: number, y: number): number {
    const key = `${cardId}-${m}-${y}`;
    if (cardMonthCache.has(key)) return cardMonthCache.get(key)!;
    const bestDay = cardBestDayMap.get(cardId) ?? 10;
    const total = purchases
      .filter((p) => p.card_id === cardId)
      .filter((p) => {
        const months = getInstallmentMonths(p.purchase_date, bestDay, p.installments_count);
        return months.some((bm) => bm.month === m && bm.year === y);
      })
      .reduce((s, p) => s + Number(p.installment_amount), 0);
    cardMonthCache.set(key, total);
    return total;
  }

  const rows: DailyRow[] = [];
  let runningBalance = startBalance;

  for (let mi = 0; mi < monthCount; mi++) {
    const mDate = new Date(startYear, startMonth - 1 + mi, 1);
    const m = mDate.getMonth() + 1;
    const y = mDate.getFullYear();
    const daysInMonth = new Date(y, m, 0).getDate();
    const isCurrentMonthFlag = m === currentMonth && y === currentYear;
    const isPastMonth = y < currentYear || (y === currentYear && m < currentMonth);

    const monthBills: Bill[] = allBills.filter((b: any) => billAppearsInMonth(b, m, y));
    const monthPayments = allBillPayments.filter((p: any) => p.month === m && p.year === y);
    const paidBillIds = new Set(monthPayments.filter((p: any) => p.is_paid).map((p: any) => p.bill_id));
    const unpaidMonthBills = monthBills.filter((b) => !paidBillIds.has(b.id));

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${y}-${pad(m)}-${pad(day)}`;
      const isToday = isCurrentMonthFlag && day === today;
      const isFuture = isPastMonth ? false : isCurrentMonthFlag ? day > today : true;

      const dayTxns = allTxns.filter((t: any) => t.date === dateStr);

      const entries: DailyEntryItem[] = dayTxns
        .filter((t: any) => t.type === "in")
        .map((t: any) => ({ description: t.description, amount: Number(t.amount), isPending: false }));

      const exits: DailyEntryItem[] = dayTxns
        .filter((t: any) => t.type === "out")
        .map((t: any) => ({ description: t.description, amount: Number(t.amount), isPending: false }));

      // Projected bill exits
      if (isToday || isFuture) {
        for (const bill of unpaidMonthBills) {
          if ((bill as any).due_day !== day) continue;
          const payment = monthPayments.find((p: any) => p.bill_id === bill.id);
          const alreadyInTxns = payment
            ? dayTxns.some((t: any) => t.bill_payment_id === payment.id)
            : false;
          if (!alreadyInTxns) {
            // For card bills, use real computed card total for this month
            let amount = Number((bill as any).amount);
            if ((bill as any).card_id) {
              amount = cardMonthTotal((bill as any).card_id, m, y);
            }
            if (amount > 0) {
              exits.push({ description: bill.name, amount, isPending: true });
            }
          }
        }
      }

      // Projected recurring entries/exits
      if (isToday || isFuture) {
        const thisDate = new Date(y, m - 1, day);
        for (const rec of recurringTxns) {
          if (rec.day_of_month !== day) continue;
          if (!recurringDueOn(rec, thisDate)) continue;
          // Already processed today → it's in dayTxns, skip
          if (rec.last_processed_date === dateStr) continue;
          // Extra guard: if the txn already exists in DB for this day (description+amount match)
          const alreadyExists = dayTxns.some(
            (t: any) => t.type === rec.type && t.description === rec.description && Number(t.amount) === Number(rec.amount)
          );
          if (alreadyExists) continue;
          const item: DailyEntryItem = { description: rec.description, amount: Number(rec.amount), isPending: true };
          if (rec.type === "in") entries.push(item);
          else exits.push(item);
        }
      }

      const totalEntries = entries.reduce((s, e) => s + e.amount, 0);
      const totalExits = exits.reduce((s, e) => s + e.amount, 0);
      runningBalance = runningBalance + totalEntries - totalExits;

      const remainingDays = daysInMonth - day;
      const dailyRate = !isFuture && remainingDays > 0 ? runningBalance / remainingDays : null;

      rows.push({ day, month: m, year: y, date: dateStr, isToday, isFuture, entries, exits, totalEntries, totalExits, balance: runningBalance, dailyRate });
    }
  }

  return { rows, startBalance };
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

export interface MonthData {
  month: number;
  year: number;
  label: string;
  total: number;
  byCategory: Record<string, number>;
  isProjection: boolean;
}

/** Build spending data for N months centered around today */
export async function getTimelineData(monthsBack: number, monthsAhead: number): Promise<MonthData[]> {
  const supabase = await createClient();
  const db = supabase as any;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [{ data: allBills }, { data: allPurchases }, { data: allCards }] = await Promise.all([
    db.from("bills").select("*").eq("is_active", true),
    db.from("card_purchases").select("*"),
    db.from("credit_cards").select("id, best_purchase_day"),
  ]);

  const bills: Bill[] = allBills ?? [];
  const purchases: CardPurchase[] = allPurchases ?? [];
  const cards: Pick<CreditCard, "id" | "best_purchase_day">[] = allCards ?? [];

  const cardBestDayMap = new Map(cards.map((c) => [c.id, c.best_purchase_day]));

  const result: MonthData[] = [];

  for (let i = -monthsBack; i <= monthsAhead; i++) {
    const date = new Date(currentYear, currentMonth - 1 + i, 1);
    const m = date.getMonth() + 1;
    const y = date.getFullYear();
    const isProjection = y > currentYear || (y === currentYear && m > currentMonth);

    const byCategory: Record<string, number> = {};

    for (const bill of bills) {
      if (!billAppearsInMonth(bill, m, y)) continue;

      let amount = Number(bill.amount);

      if (bill.card_id) {
        const bestDay = cardBestDayMap.get(bill.card_id) ?? 10;
        amount = purchases
          .filter((p) => p.card_id === bill.card_id)
          .filter((p) => {
            const months = getInstallmentMonths(p.purchase_date, bestDay, p.installments_count);
            return months.some((bm) => bm.month === m && bm.year === y);
          })
          .reduce((sum, p) => sum + Number(p.installment_amount), 0);
      }

      const cat = bill.category ?? "outro";
      byCategory[cat] = (byCategory[cat] ?? 0) + amount;
    }

    const total = Object.values(byCategory).reduce((s, v) => s + v, 0);

    const label = date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" })
      .replace(". de ", "/")
      .replace(".", "");

    result.push({ month: m, year: y, label, total, byCategory, isProjection });
  }

  return result;
}
