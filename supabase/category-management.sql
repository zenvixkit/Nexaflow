-- FINOVA category management foundation.
-- Safe additive migration: preserves existing transactions, budgets and savings goals.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  type text not null check (type in ('income','expense')),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- Prevent duplicate category names for the same user and transaction type,
-- including duplicates that differ only by letter case.
create unique index if not exists categories_user_type_name_ci
  on public.categories (user_id, type, lower(name));

create index if not exists categories_user_type_idx
  on public.categories (user_id, type);

alter table public.categories enable row level security;

drop policy if exists "Users manage their own categories" on public.categories;
create policy "Users manage their own categories" on public.categories
for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

grant select, insert, update, delete on public.categories to authenticated;

-- Seed standard categories for all existing accounts, while also preserving
-- any category names already used by their transactions or budgets.
insert into public.categories (user_id, name, type, is_default)
select u.id, seed.name, seed.type, true
from auth.users u
cross join (values
  ('Food & dining','expense'),
  ('Transport','expense'),
  ('Shopping','expense'),
  ('Bills','expense'),
  ('Entertainment','expense'),
  ('Health','expense'),
  ('Other','expense'),
  ('Salary','income'),
  ('Freelance','income'),
  ('Business','income'),
  ('Investment','income'),
  ('Other','income')
) as seed(name,type)
on conflict do nothing;

insert into public.categories (user_id, name, type, is_default)
select distinct t.user_id, t.category, t.type, false
from public.transactions t
where nullif(trim(t.category),'') is not null
on conflict do nothing;

insert into public.categories (user_id, name, type, is_default)
select distinct b.user_id, b.category, 'expense', false
from public.budgets b
where nullif(trim(b.category),'') is not null
on conflict do nothing;

-- Seed standard categories automatically for accounts created after this migration.
create or replace function public.create_finova_default_categories()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.categories (user_id, name, type, is_default) values
    (new.id,'Food & dining','expense',true),
    (new.id,'Transport','expense',true),
    (new.id,'Shopping','expense',true),
    (new.id,'Bills','expense',true),
    (new.id,'Entertainment','expense',true),
    (new.id,'Health','expense',true),
    (new.id,'Other','expense',true),
    (new.id,'Salary','income',true),
    (new.id,'Freelance','income',true),
    (new.id,'Business','income',true),
    (new.id,'Investment','income',true),
    (new.id,'Other','income',true)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_finova_user_categories_created on auth.users;
create trigger on_finova_user_categories_created
after insert on auth.users
for each row execute procedure public.create_finova_default_categories();
