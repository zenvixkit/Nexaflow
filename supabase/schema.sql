-- FINOVA initial Supabase schema. Run in Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null check (char_length(description) between 1 and 100),
  category text not null default 'Other',
  type text not null check (type in ('income','expense')),
  amount numeric(14,2) not null check (amount > 0),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  monthly_limit numeric(14,2) not null default 0 check (monthly_limit >= 0),
  spent numeric(14,2) not null default 0 check (spent >= 0),
  created_at timestamptz not null default now(),
  unique(user_id, category)
);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  saved_amount numeric(14,2) not null default 0 check (saved_amount >= 0),
  target_amount numeric(14,2) not null check (target_amount > 0),
  created_at timestamptz not null default now()
);

alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;

drop policy if exists "Users manage their own transactions" on public.transactions;
create policy "Users manage their own transactions" on public.transactions
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their own budgets" on public.budgets;
create policy "Users manage their own budgets" on public.budgets
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their own savings goals" on public.savings_goals;
create policy "Users manage their own savings goals" on public.savings_goals
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.savings_goals to authenticated;

-- Create starter budget categories and a sample goal for every new FINOVA account.
create or replace function public.create_finova_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.budgets(user_id,category,monthly_limit,spent) values
    (new.id,'Food & dining',6000,0),
    (new.id,'Transport',3000,0),
    (new.id,'Shopping',5000,0),
    (new.id,'Bills',5000,0),
    (new.id,'Entertainment',2000,0)
  on conflict (user_id,category) do nothing;

  insert into public.savings_goals(user_id,name,saved_amount,target_amount)
  select new.id,'First savings goal',0,10000
  where not exists (select 1 from public.savings_goals where user_id=new.id);
  return new;
end;
$$;

drop trigger if exists on_finova_user_created on auth.users;
create trigger on_finova_user_created
after insert on auth.users
for each row execute procedure public.create_finova_defaults();
