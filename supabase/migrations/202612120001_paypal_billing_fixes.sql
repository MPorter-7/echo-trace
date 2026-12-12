-- PayPal billing fixes from the automatic code review of the PayPal checkout.
--
-- 1. A Vault checkout that was started but not yet approved is remembered, so a
--    second click or a second tab reuses it instead of creating a second
--    monthly subscription.
alter table public.billing_entitlements
  add column if not exists paypal_pending_subscription_id text,
  add column if not exists paypal_pending_started_at timestamptz,
  add column if not exists paypal_checkout_attempt integer not null default 0 check (paypal_checkout_attempt >= 0);

-- 2. Evidence uploads need Recovery or a Vault month that is still paid for.
--    A Vault row only counts until its paid-through date (plus three days so a
--    renewal PayPal has not reported yet does not lock out a paying customer).
--    Account-discovery screenshots (the account-leads folder) stay open to every
--    signed-in user, as before. Reads and deletes are unchanged, so anyone can
--    always get their files back or remove them.
drop policy if exists "owner_insert" on public.archive_files;
create policy "owner_insert" on public.archive_files for insert to authenticated with check (
  user_id = (select auth.uid())
  and storage_path like (select auth.uid())::text || '/%'
  and exists (
    select 1 from public.billing_entitlements b
    where b.user_id = (select auth.uid())
      and (
        b.recovery_owned
        or (b.subscription_status in ('active','trialing')
            and (b.current_period_end is null or b.current_period_end + interval '3 days' > now()))
      )
  )
);

drop policy if exists "archive_owner_insert" on storage.objects;
create policy "archive_owner_insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'private-archives'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (
    (storage.foldername(name))[2] = 'account-leads'
    or exists (
      select 1 from public.billing_entitlements b
      where b.user_id = (select auth.uid())
        and (
          b.recovery_owned
          or (b.subscription_status in ('active','trialing')
              and (b.current_period_end is null or b.current_period_end + interval '3 days' > now()))
        )
    )
  )
);

-- The account-discovery upload policy covered the whole private folder, which
-- also let evidence uploads skip the paid check above. It now covers only the
-- account-leads folder it was made for.
drop policy if exists "account_discovery_evidence_storage_insert" on storage.objects;
create policy "account_discovery_evidence_storage_insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'private-archives'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] = 'account-leads'
);
