-- NexaFlow consent-based bank connections (Account Aggregator) and imported bank data.
create table if not exists public.bank_account_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'setu_aa',
  consent_id text not null unique,
  consent_url text,
  consent_status text not null default 'PENDING'
    check (consent_status in ('PENDING','ACTIVE','APPROVED','REJECTED','REVOKED','EXPIRED','FAILED')),
  mobile_last4 text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_synced_at timestamptz
);
create index if not exists bank_connections_user_idx
  on public.bank_account_connections(user_id, created_at desc);
alter table public.bank_account_connections enable row level security;
drop policy if exists "Users can read their own bank connections" on public.bank_account_connections;
create policy "Users can read their own bank connections"
  on public.bank_account_connections for select to authenticated
  using (auth.uid() = user_id);
revoke all on public.bank_account_connections from anon, authenticated;
grant select on public.bank_account_connections to authenticated;
grant all on public.bank_account_connections to service_role;

create table if not exists public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.bank_account_connections(id) on delete cascade,
  provider_account_ref text not null,
  fip_id text,
  bank_name text,
  masked_account_number text,
  account_type text,
  current_balance numeric(16,2),
  currency text not null default 'INR',
  balance_as_of timestamptz,
  account_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider_account_ref)
);
create index if not exists bank_accounts_user_idx on public.bank_accounts(user_id, created_at desc);
alter table public.bank_accounts enable row level security;
drop policy if exists "Users can read their own bank accounts" on public.bank_accounts;
create policy "Users can read their own bank accounts"
  on public.bank_accounts for select to authenticated using (auth.uid() = user_id);
revoke all on public.bank_accounts from anon, authenticated;
grant select on public.bank_accounts to authenticated;
grant all on public.bank_accounts to service_role;

-- Link imported AA transactions to their source account and make re-sync idempotent.
alter table public.transactions add column if not exists source_ref text;
alter table public.transactions add column if not exists source_account_id uuid references public.bank_accounts(id) on delete set null;
create unique index if not exists transactions_user_source_ref_unique
  on public.transactions(user_id, source_ref) where source_ref is not null;

create or replace function public.set_bank_account_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists bank_accounts_updated_at on public.bank_accounts;
create trigger bank_accounts_updated_at before update on public.bank_accounts
for each row execute function public.set_bank_account_updated_at();
drop trigger if exists bank_connections_updated_at on public.bank_account_connections;
create trigger bank_connections_updated_at before update on public.bank_account_connections
for each row execute function public.set_bank_account_updated_at();
