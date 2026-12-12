-- PayPal billing: EchoTrace checkout moves from Stripe to PayPal.
-- Entitlement writes stay server-only (edge functions with the service role);
-- signed-in users can still only read their own row.
alter table public.billing_entitlements
  add column if not exists payment_provider text check (payment_provider in ('stripe','paypal')),
  add column if not exists paypal_order_id text,
  add column if not exists paypal_subscription_id text,
  add column if not exists billing_consent_at timestamptz;

create unique index if not exists billing_entitlements_paypal_order_idx
  on public.billing_entitlements(paypal_order_id) where paypal_order_id is not null;
create unique index if not exists billing_entitlements_paypal_subscription_idx
  on public.billing_entitlements(paypal_subscription_id) where paypal_subscription_id is not null;

-- Server-only settings, such as the PayPal plan id created for Vault in each PayPal mode.
create table if not exists public.billing_settings (
  key text primary key check (char_length(key) between 1 and 120),
  value text not null check (char_length(value) between 1 and 500),
  updated_at timestamptz not null default now()
);
alter table public.billing_settings enable row level security;
revoke all on public.billing_settings from anon, authenticated;

-- Entitlements are written only by edge functions; signed-in users only read.
revoke insert, update, delete on public.billing_entitlements from anon, authenticated;
