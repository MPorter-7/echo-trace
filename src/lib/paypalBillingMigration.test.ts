import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(new URL('../../supabase/migrations/202612110001_paypal_billing.sql', import.meta.url), 'utf8')

describe('PayPal billing migration', () => {
  it('keeps billing writes server-only', () => {
    expect(migration).toContain('revoke insert, update, delete on public.billing_entitlements from anon, authenticated')
    expect(migration).toContain('alter table public.billing_settings enable row level security')
    expect(migration).toContain('revoke all on public.billing_settings from anon, authenticated')
    expect(migration).not.toContain('create policy')
  })

  it('stops one PayPal payment from unlocking two accounts', () => {
    expect(migration).toContain('billing_entitlements_paypal_order_idx')
    expect(migration).toContain('billing_entitlements_paypal_subscription_idx')
  })
})
