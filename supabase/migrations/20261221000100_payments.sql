create table if not exists public.payment_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null default 'razorpay' check (provider='razorpay'),
 provider_payment_link_id text unique,
 provider_payment_id text unique,
 reference_id text not null unique,
 short_url text,
 description text not null check (char_length(description) between 1 and 255),
 amount_paise bigint not null check (amount_paise between 100 and 100000000),
 currency text not null default 'INR' check (currency='INR'),
 status text not null default 'created' check (status in ('created','paid','cancelled','failed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 paid_at timestamptz
);
create index if not exists payment_orders_user_created_idx on public.payment_orders(user_id,created_at desc);
alter table public.payment_orders enable row level security;
drop policy if exists "Users can read their own payment orders" on public.payment_orders;
create policy "Users can read their own payment orders" on public.payment_orders for select to authenticated using (auth.uid()=user_id);
revoke all on public.payment_orders from anon,authenticated;
grant select on public.payment_orders to authenticated;
grant all on public.payment_orders to service_role;
create table if not exists public.payment_webhook_events (
 provider_event_id text primary key,
 event_type text not null,
 received_at timestamptz not null default now()
);
alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from anon,authenticated;
grant all on public.payment_webhook_events to service_role;
create or replace function public.set_payment_order_updated_at() returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists payment_orders_updated_at on public.payment_orders;
create trigger payment_orders_updated_at before update on public.payment_orders for each row execute function public.set_payment_order_updated_at();
