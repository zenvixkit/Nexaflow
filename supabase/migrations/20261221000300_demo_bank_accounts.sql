-- Fictional bank records for NexaFlow's authenticated demo verification only.
-- Never insert real customer banking information into this table.
create table if not exists public.demo_bank_accounts (
  id uuid primary key default gen_random_uuid(),
  bank_name text not null,
  account_holder_name text not null,
  account_number text not null,
  mobile_number text not null,
  demo_balance_paise bigint not null default 2500000 check (demo_balance_paise >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint demo_bank_accounts_bank_account_unique unique (bank_name, account_number)
);
create index if not exists demo_bank_accounts_lookup_idx
  on public.demo_bank_accounts (bank_name, account_number, mobile_number)
  where is_active = true;
alter table public.demo_bank_accounts enable row level security;
revoke all on public.demo_bank_accounts from anon, authenticated;
grant all on public.demo_bank_accounts to service_role;

insert into public.demo_bank_accounts
  (bank_name, account_holder_name, account_number, mobile_number, demo_balance_paise)
values
  ('City Union Bank', 'Demo Customer One', '900100200300', '9000000001', 2500000),
  ('State Bank of India', 'Demo Customer Two', '900100200301', '9000000002', 1250000),
  ('HDFC Bank', 'Demo Customer Three', '900100200302', '9000000003', 5000000),
  ('ICICI Bank', 'Demo Customer Four', '900100200303', '9000000004', 875000),
  ('Axis Bank', 'Demo Customer Five', '900100200304', '9000000005', 3000000)
on conflict (bank_name, account_number) do update set
  account_holder_name = excluded.account_holder_name,
  mobile_number = excluded.mobile_number,
  demo_balance_paise = excluded.demo_balance_paise,
  is_active = true;
