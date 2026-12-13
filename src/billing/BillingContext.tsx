import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { supabase } from '../lib/supabase'

export type BillingPlan = 'free' | 'recovery' | 'vault'

interface BillingRow {
  recovery_owned: boolean
  subscription_status: string
  current_period_end: string | null
  cancel_at_period_end: boolean
  stripe_customer_id: string | null
  payment_provider: string | null
  paypal_subscription_id: string | null
  paypal_order_id: string | null
  paypal_pending_subscription_id: string | null
}

// Matches the evidence-upload rule in the database: a Vault month counts until
// its paid-through date plus three days, so a renewal PayPal has not reported
// yet does not lock out a paying customer.
const VAULT_GRACE_MS = 3 * 24 * 60 * 60 * 1000
// While the site is open, PayPal changes (renewals, cancels, a held payment that
// clears) are picked up this often, and whenever the tab comes back into view.
const SYNC_EVERY_MS = 10 * 60 * 1000

export function vaultIsPaid(row: Pick<BillingRow, 'subscription_status' | 'current_period_end'> | null, now = Date.now()) {
  if (!row || !['active', 'trialing'].includes(row.subscription_status)) return false
  if (!row.current_period_end) return true
  return Date.parse(row.current_period_end) + VAULT_GRACE_MS > now
}

interface BillingContextValue {
  plan: BillingPlan
  billing: BillingRow | null
  loading: boolean
  refresh: () => Promise<void>
  startCheckout: (plan: Exclude<BillingPlan, 'free'>, consentedAt: string) => Promise<string>
  openPortal: () => Promise<string>
}

const BillingContext = createContext<BillingContextValue | null>(null)

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [billing, setBilling] = useState<BillingRow | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!supabase || !user) { setBilling(null); setLoading(false); return }
    setLoading(true)
    const { data } = await supabase.from('billing_entitlements').select('recovery_owned,subscription_status,current_period_end,cancel_at_period_end,stripe_customer_id,payment_provider,paypal_subscription_id,paypal_order_id,paypal_pending_subscription_id').maybeSingle()
    setBilling((data as BillingRow | null) ?? null)
    setLoading(false)
  }, [user])

  // Renewals, cancellations and held payments are settled on PayPal, so check
  // with PayPal when the site opens, every few minutes while it stays open, and
  // whenever the tab comes back into view. The database also stops counting a
  // Vault month once it has run out, so access never depends on this alone.
  const needsSync = Boolean(billing?.paypal_subscription_id || billing?.paypal_pending_subscription_id || (billing?.paypal_order_id && !billing.recovery_owned))
  const syncing = useRef(false)
  const lastSync = useRef(0)
  useEffect(() => {
    if (!supabase || !user || !needsSync) return
    const client = supabase
    const sync = () => {
      if (syncing.current || Date.now() - lastSync.current < 30_000) return
      syncing.current = true
      lastSync.current = Date.now()
      void client.functions.invoke('confirm-checkout', { method: 'POST', body: { sync: true } })
        .then(({ data, error }) => { if (!error && (data as { synced?: boolean } | null)?.synced) void refresh() })
        .finally(() => { syncing.current = false })
    }
    sync()
    const timer = window.setInterval(sync, SYNC_EVERY_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') sync() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [needsSync, refresh, user])

  useEffect(() => { void refresh() }, [refresh])

  const invoke = useCallback(async (name: string, body?: Record<string, unknown>) => {
    if (!supabase) throw new Error('Payments are not configured.')
    const { data, error } = await supabase.functions.invoke(name, { method: 'POST', body })
    if (error) {
      const response = (error as { context?: Response }).context
      let detail: { error?: string } | null = data as { error?: string } | null
      if (!detail?.error && response) {
        try { detail = await response.clone().json() as { error?: string } }
        catch { /* Keep the safe fallback below when no JSON response is available. */ }
      }
      throw new Error(detail?.error ?? 'The billing request failed.')
    }
    const url = (data as { url?: string } | null)?.url
    if (!url) throw new Error('The billing page could not be opened.')
    return url
  }, [])

  const startCheckout = useCallback((plan: 'recovery' | 'vault', consentedAt: string) => invoke('create-checkout', { plan, consentedAt }), [invoke])
  const openPortal = useCallback(() => invoke('create-billing-portal'), [invoke])
  const plan: BillingPlan = vaultIsPaid(billing) ? 'vault' : billing?.recovery_owned ? 'recovery' : 'free'
  const value = useMemo(() => ({ plan, billing, loading, refresh, startCheckout, openPortal }), [billing, loading, openPortal, plan, refresh, startCheckout])
  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>
}

export function useBilling() {
  const value = useContext(BillingContext)
  if (!value) throw new Error('useBilling must be used inside BillingProvider')
  return value
}
