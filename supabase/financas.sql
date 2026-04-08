-- ============================================================
-- MÓDULO FINANCEIRO — Rodar no Supabase SQL Editor
-- ============================================================

-- Cartões de crédito
create table if not exists credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  name text not null,
  limit_amount numeric(12,2) not null default 0,
  best_purchase_day int not null check (best_purchase_day between 1 and 31),
  due_day int not null check (due_day between 1 and 31),
  color text not null default '#10b981',
  created_at timestamptz default now()
);

alter table credit_cards enable row level security;
create policy "users manage own credit_cards" on credit_cards
  for all using (auth.uid() = user_id);

-- Compras no cartão
create table if not exists card_purchases (
  id uuid primary key default gen_random_uuid(),
  card_id uuid references credit_cards(id) on delete cascade not null,
  name text not null,
  place text,
  category text not null default 'outro',
  total_amount numeric(12,2) not null,
  is_installment boolean not null default false,
  installments_count int not null default 1,
  installment_amount numeric(12,2) not null,
  purchase_date date not null,
  created_at timestamptz default now()
);

alter table card_purchases enable row level security;
create policy "users manage own card_purchases" on card_purchases
  for all using (
    exists (
      select 1 from credit_cards
      where credit_cards.id = card_purchases.card_id
        and credit_cards.user_id = auth.uid()
    )
  );

-- Contas bancárias
create table if not exists bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  name text not null,
  bank_name text not null,
  checking_balance numeric(12,2) not null default 0,
  investment_balance numeric(12,2) not null default 0,
  color text not null default '#3b82f6',
  created_at timestamptz default now()
);

alter table bank_accounts enable row level security;
create policy "users manage own bank_accounts" on bank_accounts
  for all using (auth.uid() = user_id);

-- Transações bancárias
create table if not exists bank_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references bank_accounts(id) on delete cascade not null,
  type text not null check (type in ('in', 'out')),
  amount numeric(12,2) not null,
  description text not null,
  date date not null,
  bill_payment_id uuid,
  created_at timestamptz default now()
);

alter table bank_transactions enable row level security;
create policy "users manage own bank_transactions" on bank_transactions
  for all using (
    exists (
      select 1 from bank_accounts
      where bank_accounts.id = bank_transactions.account_id
        and bank_accounts.user_id = auth.uid()
    )
  );

-- Contas a vencer
create table if not exists bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  name text not null,
  category text not null default 'outro',
  amount numeric(12,2) not null default 0,
  due_day int not null check (due_day between 1 and 31),
  recurrence text not null default 'monthly'
    check (recurrence in ('monthly','bimonthly','quarterly','semiannual','annual','once')),
  card_id uuid references credit_cards(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz default now()
);

alter table bills enable row level security;
create policy "users manage own bills" on bills
  for all using (auth.uid() = user_id);

-- Histórico de pagamentos de contas
create table if not exists bill_payments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid references bills(id) on delete cascade not null,
  month int not null check (month between 1 and 12),
  year int not null,
  is_paid boolean not null default false,
  paid_date date,
  account_id uuid references bank_accounts(id) on delete set null,
  amount_paid numeric(12,2),
  created_at timestamptz default now(),
  unique (bill_id, month, year)
);

alter table bill_payments enable row level security;
create policy "users manage own bill_payments" on bill_payments
  for all using (
    exists (
      select 1 from bills
      where bills.id = bill_payments.bill_id
        and bills.user_id = auth.uid()
    )
  );

-- Adicionar foreign key de bill_payments em bank_transactions
alter table bank_transactions
  add constraint fk_bill_payment
  foreign key (bill_payment_id) references bill_payments(id) on delete set null;

-- ============================================================
-- MIGRATIONS — rodar separadamente se as tabelas já existem
-- ============================================================

-- Adicionar coluna is_recurring em card_purchases (se ainda não existir)
alter table card_purchases add column if not exists is_recurring boolean not null default false;

-- Adicionar coluna category em bank_transactions (débitos com categoria)
alter table bank_transactions add column if not exists category text not null default 'outro';

-- Categorias personalizadas do usuário
-- Função atômica para ajustar checking_balance (evita race condition de read-then-write)
create or replace function adjust_checking_balance(p_account_id uuid, p_delta numeric)
returns void language sql security definer as $$
  update bank_accounts set checking_balance = checking_balance + p_delta where id = p_account_id;
$$;

-- Entradas/saídas recorrentes bancárias (ex: salários fixos de clientes)
create table if not exists recurring_bank_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references bank_accounts(id) on delete cascade not null,
  type text not null check (type in ('in', 'out')),
  amount numeric(12,2) not null,
  description text not null,
  day_of_month int not null check (day_of_month between 1 and 31),
  recurrence text not null default 'monthly'
    check (recurrence in ('monthly','bimonthly','quarterly','semiannual','annual')),
  is_active boolean not null default true,
  last_processed_date date,
  created_at timestamptz default now()
);

alter table recurring_bank_transactions enable row level security;
create policy "users manage own recurring_bank_transactions" on recurring_bank_transactions
  for all using (
    exists (
      select 1 from bank_accounts
      where bank_accounts.id = recurring_bank_transactions.account_id
        and bank_accounts.user_id = auth.uid()
    )
  );

-- Categorias personalizadas do usuário
create table if not exists user_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  key text not null,
  label text not null,
  created_at timestamptz default now(),
  unique (user_id, key)
);

alter table user_categories enable row level security;
create policy "users manage own user_categories" on user_categories
  for all using (auth.uid() = user_id);
