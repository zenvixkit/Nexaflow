-- FINOVA database security hardening.
-- Safe to run in Supabase SQL Editor. Does not delete or modify financial rows.
-- Uses Supabase Auth identity and row-level security; browser users never receive a service-role key.

begin;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  type text not null check (type in ('income','expense')),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);



alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.categories enable row level security;

drop policy if exists "Users manage their own transactions" on public.transactions;
create policy "Users manage their own transactions"
on public.transactions for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage their own budgets" on public.budgets;
create policy "Users manage their own budgets"
on public.budgets for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage their own savings goals" on public.savings_goals;
create policy "Users manage their own savings goals"
on public.savings_goals for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users manage their own categories" on public.categories;
create policy "Users manage their own categories"
on public.categories for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

revoke all on table public.transactions, public.budgets, public.savings_goals, public.categories from anon;
revoke all on table public.transactions, public.budgets, public.savings_goals, public.categories from public;

grant select, insert, update, delete on table public.transactions, public.budgets, public.savings_goals, public.categories to authenticated;

create index if not exists transactions_user_occurred_at_idx
  on public.transactions(user_id, occurred_at desc);
create index if not exists budgets_user_idx on public.budgets(user_id);
create index if not exists savings_goals_user_idx on public.savings_goals(user_id);
create index if not exists categories_user_idx on public.categories(user_id);

commit;

-- Verification: these should all report rowsecurity = true.
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('transactions','budgets','savings_goals','categories')
order by tablename;

-- Verify only authenticated role has table privileges.
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema='public'
  and table_name in ('transactions','budgets','savings_goals','categories')
order by table_name, grantee, privilege_type;
