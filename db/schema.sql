-- ============================================================
-- SCHEMA COMPLETO — Neon (Postgres)
-- Rodar UMA vez no SQL Editor da Neon, com o banco vazio.
-- Recria todas as tabelas do app + usuários + segurança por usuário (RLS).
-- ============================================================

-- ─── Usuários e "auth.uid()" ────────────────────────────────────────────────
-- O app grava o id do usuário logado em request.jwt.claim.sub a cada consulta
-- (ver lib/db/client.ts). auth.uid() lê esse valor, igual fazia a Supabase,
-- então as policies abaixo funcionam do mesmo jeito.

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

-- Papel usado pelo app para as consultas do usuário logado.
-- O dono do banco ignora RLS, por isso o app troca para este papel.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  execute format('grant authenticated to %I', current_user);
end $$;

grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

-- ─── Tarefas ────────────────────────────────────────────────────────────────

create table projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

create table tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text,
  -- "YYYY-MM-DD" ou "YYYY-MM-DDTHH:MM" (sem fuso), como o app envia
  execution_date timestamp,
  project_id uuid references projects(id) on delete set null,
  priority_level int not null default 1,
  is_completed boolean not null default false,
  is_recurring boolean not null default false,
  recurrence_type text check (recurrence_type in ('daily', 'weekly', 'monthly')),
  recurrence_parent_id uuid references tasks(id) on delete set null,
  has_time boolean not null default false,
  energy_level text check (energy_level in ('high', 'medium', 'low')),
  is_long_task boolean not null default false,
  is_in_progress boolean not null default false,
  started_at date,
  created_at timestamptz not null default now()
);
create index on tasks (user_id, execution_date);

create table task_tags (
  task_id uuid not null references tasks(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  primary key (task_id, tag_id)
);

-- ─── Metas, hábitos, listas ─────────────────────────────────────────────────

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text,
  deadline date,
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  is_priority boolean not null default false,
  created_at timestamptz not null default now()
);

create table goal_tasks (
  goal_id uuid not null references goals(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  primary key (goal_id, task_id)
);

create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  target_days_per_week int not null default 7,
  created_at timestamptz not null default now()
);

create table habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits(id) on delete cascade,
  logged_date date not null,
  unique (habit_id, logged_date)
);

create table lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references lists(id) on delete cascade,
  text text not null,
  is_checked boolean not null default false,
  created_at timestamptz not null default now()
);

-- ─── Fitness ────────────────────────────────────────────────────────────────

create table workout_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 7),
  name text,
  created_at timestamptz not null default now(),
  unique (user_id, day_of_week)
);

create table exercises (
  id uuid primary key default gen_random_uuid(),
  workout_day_id uuid not null references workout_days(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  reference_url text,
  sets int not null default 3,
  reps text not null default '10',
  exercise_type text not null default 'workout' check (exercise_type in ('warmup', 'workout', 'cardio')),
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table diet_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 7),
  created_at timestamptz not null default now(),
  unique (user_id, day_of_week)
);

create table meal_items (
  id uuid primary key default gen_random_uuid(),
  diet_day_id uuid not null references diet_days(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'snack', 'dinner')),
  name text not null,
  grams numeric(10,2),
  measurement text not null default 'g' check (measurement in ('g', 'un')),
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table meal_item_substitutes (
  id uuid primary key default gen_random_uuid(),
  meal_item_id uuid not null references meal_items(id) on delete cascade,
  name text not null,
  grams numeric(10,2),
  created_at timestamptz not null default now()
);

-- ─── Google Agenda ──────────────────────────────────────────────────────────

create table google_tokens (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  access_token text not null,
  refresh_token text,
  expires_at bigint not null,
  updated_at timestamptz not null default now()
);

-- ─── Finanças ───────────────────────────────────────────────────────────────

create table credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  limit_amount numeric(12,2) not null default 0,
  best_purchase_day int not null check (best_purchase_day between 1 and 31),
  due_day int not null check (due_day between 1 and 31),
  color text not null default '#10b981',
  created_at timestamptz not null default now()
);

create table card_purchases (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references credit_cards(id) on delete cascade,
  name text not null,
  place text,
  category text not null default 'outro',
  total_amount numeric(12,2) not null,
  is_installment boolean not null default false,
  is_recurring boolean not null default false,
  installments_count int not null default 1,
  installment_amount numeric(12,2) not null,
  purchase_date date not null,
  created_at timestamptz not null default now()
);

create table bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  bank_name text not null,
  checking_balance numeric(12,2) not null default 0,
  investment_balance numeric(12,2) not null default 0,
  color text not null default '#3b82f6',
  created_at timestamptz not null default now()
);

create table bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'outro',
  amount numeric(12,2) not null default 0,
  due_day int not null check (due_day between 1 and 31),
  recurrence text not null default 'monthly'
    check (recurrence in ('monthly','bimonthly','quarterly','semiannual','annual','once')),
  card_id uuid references credit_cards(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table bill_payments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references bills(id) on delete cascade,
  month int not null check (month between 1 and 12),
  year int not null,
  is_paid boolean not null default false,
  paid_date date,
  account_id uuid references bank_accounts(id) on delete set null,
  amount_paid numeric(12,2),
  created_at timestamptz not null default now(),
  unique (bill_id, month, year)
);

create table bank_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references bank_accounts(id) on delete cascade,
  type text not null check (type in ('in', 'out')),
  amount numeric(12,2) not null,
  description text not null,
  date date not null,
  category text not null default 'outro',
  bill_payment_id uuid references bill_payments(id) on delete set null,
  created_at timestamptz not null default now()
);

create table recurring_bank_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references bank_accounts(id) on delete cascade,
  type text not null check (type in ('in', 'out')),
  amount numeric(12,2) not null,
  description text not null,
  day_of_month int not null check (day_of_month between 1 and 31),
  recurrence text not null default 'monthly'
    check (recurrence in ('monthly','bimonthly','quarterly','semiannual','annual')),
  is_active boolean not null default true,
  last_processed_date date,
  created_at timestamptz not null default now()
);

create table user_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null,
  label text not null,
  created_at timestamptz not null default now(),
  unique (user_id, key)
);

-- Ajuste atômico de saldo (só mexe em contas do próprio usuário)
create or replace function adjust_checking_balance(p_account_id uuid, p_delta numeric)
returns void language sql security definer set search_path = public as $$
  update bank_accounts
     set checking_balance = checking_balance + p_delta
   where id = p_account_id and user_id = auth.uid();
$$;

-- ─── Permissões e RLS ───────────────────────────────────────────────────────

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function adjust_checking_balance(uuid, numeric) to authenticated;

-- Tabelas com user_id: cada um só vê/edita o que é seu
do $$
declare t text;
begin
  foreach t in array array[
    'projects','tags','tasks','goals','habits','lists','workout_days','exercises',
    'diet_days','meal_items','google_tokens','credit_cards','bank_accounts','bills','user_categories'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy own_rows on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Tabelas filhas: acesso pelo dono da linha "pai"
do $$
declare r record;
begin
  for r in select * from (values
    ('task_tags', 'task_id', 'tasks'),
    ('goal_tasks', 'goal_id', 'goals'),
    ('habit_logs', 'habit_id', 'habits'),
    ('list_items', 'list_id', 'lists'),
    ('meal_item_substitutes', 'meal_item_id', 'meal_items'),
    ('card_purchases', 'card_id', 'credit_cards'),
    ('bank_transactions', 'account_id', 'bank_accounts'),
    ('recurring_bank_transactions', 'account_id', 'bank_accounts'),
    ('bill_payments', 'bill_id', 'bills')
  ) as v(child, fk, parent) loop
    execute format('alter table %I enable row level security', r.child);
    execute format(
      'create policy own_rows on %1$I for all
         using (exists (select 1 from %3$I p where p.id = %1$I.%2$I and p.user_id = auth.uid()))
         with check (exists (select 1 from %3$I p where p.id = %1$I.%2$I and p.user_id = auth.uid()))',
      r.child, r.fk, r.parent);
  end loop;
end $$;
