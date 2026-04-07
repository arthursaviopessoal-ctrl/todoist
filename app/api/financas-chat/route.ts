import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { NextRequest } from "next/server";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

async function getFinancasContext(userId: string) {
  const supabase = await createClient();
  const db = supabase as any;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [accountsRes, cardsRes, purchasesRes, billsRes, recurringRes, categoriesRes] =
    await Promise.all([
      db.from("bank_accounts").select("*").eq("user_id", userId),
      db.from("credit_cards").select("*").eq("user_id", userId),
      db
        .from("card_purchases")
        .select("*, card:credit_cards(name, user_id)")
        .eq("card.user_id", userId)
        .order("purchase_date", { ascending: false })
        .limit(60),
      db
        .from("bills")
        .select("*, payments:bill_payments(*)")
        .eq("user_id", userId),
      db
        .from("recurring_bank_transactions")
        .select("*, account:bank_accounts(name, user_id)")
        .eq("account.user_id", userId)
        .eq("is_active", true),
      db.from("user_categories").select("key, label").eq("user_id", userId),
    ]);

  const accounts = (accountsRes.data ?? []).map((a: any) => ({
    name: a.name,
    bank: a.bank_name,
    checking: Number(a.checking_balance),
    investment: Number(a.investment_balance),
    total: Number(a.checking_balance) + Number(a.investment_balance),
  }));

  const totalBalance = accounts.reduce((s: number, a: any) => s + a.total, 0);
  const totalChecking = accounts.reduce((s: number, a: any) => s + a.checking, 0);
  const totalInvestment = accounts.reduce((s: number, a: any) => s + a.investment, 0);

  const cards = (cardsRes.data ?? []).map((c: any) => ({
    id: c.id,
    name: c.name,
    limit: Number(c.limit_amount),
    due_day: c.due_day,
    best_purchase_day: c.best_purchase_day,
  }));

  const purchases = (purchasesRes.data ?? [])
    .filter((p: any) => p.card?.user_id === userId)
    .map((p: any) => ({
      name: p.name,
      card: p.card?.name,
      category: p.category,
      amount: Number(p.installment_amount),
      total: Number(p.total_amount),
      installments: p.installments_count,
      is_installment: p.is_installment,
      is_recurring: p.is_recurring,
      date: p.purchase_date,
    }));

  // Group purchases by month for context
  const purchasesByMonth: Record<string, typeof purchases> = {};
  for (const p of purchases) {
    const key = p.date?.slice(0, 7) ?? "sem data";
    if (!purchasesByMonth[key]) purchasesByMonth[key] = [];
    purchasesByMonth[key].push(p);
  }

  const bills = (billsRes.data ?? []).map((b: any) => {
    const latestPayment = (b.payments ?? []).find(
      (p: any) => p.month === currentMonth && p.year === currentYear
    );
    return {
      name: b.name,
      category: b.category,
      amount: Number(b.amount),
      due_day: b.due_day,
      recurrence: b.recurrence,
      is_paid_this_month: latestPayment?.is_paid ?? false,
    };
  });

  const unpaidBills = bills.filter((b: any) => !b.is_paid_this_month);
  const totalUnpaid = unpaidBills.reduce((s: number, b: any) => s + b.amount, 0);

  const recurring = (recurringRes.data ?? [])
    .filter((r: any) => r.account?.user_id === userId)
    .map((r: any) => ({
      description: r.description,
      account: r.account?.name,
      type: r.type === "in" ? "entrada" : "saída",
      amount: Number(r.amount),
      day_of_month: r.day_of_month,
      recurrence: r.recurrence,
    }));

  const monthlyIncome = recurring
    .filter((r: any) => r.type === "entrada" && r.recurrence === "monthly")
    .reduce((s: number, r: any) => s + r.amount, 0);

  return {
    today,
    currentMonth,
    currentYear,
    totalBalance,
    totalChecking,
    totalInvestment,
    accounts,
    cards,
    purchases,
    purchasesByMonth,
    bills,
    unpaidBills,
    totalUnpaid,
    recurring,
    monthlyIncome,
  };
}

function fmt(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function buildSystemPrompt(ctx: Awaited<ReturnType<typeof getFinancasContext>>) {
  const {
    today, currentMonth, currentYear,
    totalBalance, totalChecking, totalInvestment,
    accounts, cards, purchasesByMonth, unpaidBills, totalUnpaid,
    recurring, monthlyIncome,
  } = ctx;

  const monthName = new Date(currentYear, currentMonth - 1, 1)
    .toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const recentMonths = Object.entries(purchasesByMonth)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 3);

  return `Você é o assistente financeiro pessoal do usuário, integrado ao sistema Antigravity. Você tem acesso completo aos dados financeiros do usuário e pode analisar gastos, projetar saldos futuros, opinar sobre compras e dar conselhos financeiros práticos.

Hoje é ${today} (fuso horário: America/Sao_Paulo). Mês atual: ${monthName}.

## Saldos atuais
- **Total geral:** ${fmt(totalBalance)}
- **Conta corrente:** ${fmt(totalChecking)}
- **Investimentos:** ${fmt(totalInvestment)}

## Contas bancárias
${accounts.map((a: any) => `- **${a.name}** (${a.bank}): corrente ${fmt(a.checking)}${a.investment > 0 ? ` + investimento ${fmt(a.investment)}` : ""}`).join("\n")}

## Cartões de crédito
${cards.length === 0 ? "Nenhum cartão cadastrado." : cards.map((c: any) => `- **${c.name}**: limite ${fmt(c.limit)}, melhor compra até dia ${c.best_purchase_day}, vence dia ${c.due_day}`).join("\n")}

## Contas a pagar (${monthName}) — ${unpaidBills.length} pendentes, total ${fmt(totalUnpaid)}
${unpaidBills.length === 0 ? "Nenhuma conta pendente." : unpaidBills.map((b: any) => `- ${b.name}: ${fmt(b.amount)} (vence dia ${b.due_day})`).join("\n")}

## Receitas recorrentes mensais
${recurring.filter((r: any) => r.type === "entrada").length === 0 ? "Nenhuma." : recurring.filter((r: any) => r.type === "entrada").map((r: any) => `- ${r.description} (${r.account}): ${fmt(r.amount)} todo dia ${r.day_of_month} [${r.recurrence}]`).join("\n")}
**Total mensal de entradas recorrentes: ${fmt(monthlyIncome)}**

## Saídas recorrentes
${recurring.filter((r: any) => r.type === "saída").length === 0 ? "Nenhuma." : recurring.filter((r: any) => r.type === "saída").map((r: any) => `- ${r.description} (${r.account}): ${fmt(r.amount)} todo dia ${r.day_of_month} [${r.recurrence}]`).join("\n")}

## Gastos no cartão (últimos meses)
${recentMonths.map(([month, ps]) => {
  const total = (ps as any[]).reduce((s, p) => s + p.amount, 0);
  const byCategory: Record<string, number> = {};
  for (const p of ps as any[]) {
    byCategory[p.category] = (byCategory[p.category] ?? 0) + p.amount;
  }
  const cats = Object.entries(byCategory)
    .sort(([, a], [, b]) => b - a)
    .map(([k, v]) => `${k}: ${fmt(v)}`)
    .join(", ");
  return `**${month}** — total ${fmt(total)}: ${cats}`;
}).join("\n")}

## Instruções
- Responda sempre em português do Brasil
- Seja direto, prático e financeiramente preciso
- Use markdown: **negrito**, listas com -, títulos com ##
- Ao falar de dinheiro, use sempre o formato R$ 1.234,56
- Para projeções de saldo futuro, considere entradas recorrentes, contas a pagar e histórico de gastos no cartão
- Quando opinar sobre uma compra, leve em conta o saldo disponível, comprometimentos futuros e o padrão de gastos do usuário
- Seja honesto: se o saldo estiver apertado, diga claramente
- Não mencione IDs internos nas respostas`;
}

function toAnthropicMessages(messages: any[]): Anthropic.MessageParam[] {
  return messages.map((msg) => {
    if (typeof msg.content === "string") {
      return { role: msg.role, content: msg.content };
    }
    return {
      role: msg.role,
      content: msg.content.map((block: any) => {
        if (block.type === "text") return { type: "text" as const, text: block.text };
        return { type: "text" as const, text: "" };
      }),
    };
  });
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response("Não autorizado", { status: 401 });

    const { messages } = await req.json();
    const ctx = await getFinancasContext(user.id);
    const systemPrompt = buildSystemPrompt(ctx);
    const anthropicMessages = toAnthropicMessages(messages);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: object) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          const response = await anthropic.messages.create({
            model: "claude-sonnet-4-6",
            max_tokens: 2048,
            system: systemPrompt,
            messages: anthropicMessages,
          });

          for (const block of response.content) {
            if (block.type === "text" && block.text) {
              send({ type: "text", text: block.text });
            }
          }

          send({ type: "done" });
          controller.close();
        } catch (err: any) {
          send({ type: "error", message: err.message });
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
