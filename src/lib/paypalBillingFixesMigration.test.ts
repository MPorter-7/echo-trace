import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(new URL('../../supabase/migrations/202612120001_paypal_billing_fixes.sql', import.meta.url), 'utf8')

describe('PayPal billing fixes migration', () => {
  it('only counts a Vault month while it is still paid for', () => {
    expect(migration.match(/b\.current_period_end \+ interval '3 days' > now\(\)/g)?.length).toBe(2)
    expect(migration).toContain('b.recovery_owned')
  })

  it('keeps account-discovery screenshots open and limits that policy to its own folder', () => {
    expect(migration).toContain("(storage.foldername(name))[2] = 'account-leads'")
    expect(migration).toContain('drop policy if exists "account_discovery_evidence_storage_insert"')
    expect(migration).not.toContain('drop policy if exists "archive_owner_select"')
    expect(migration).not.toContain('drop policy if exists "archive_owner_delete"')
    expect(migration).not.toContain('grant insert')
  })
})
