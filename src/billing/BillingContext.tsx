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
    const { data } = await supabase.from('billing_entitlements').select('recovery_owned,subscription_status,current_period_end,cancel_at_period_end,stripe_customer_id,payment_provider,paypal_subscription_id').maybeSingle()
    setBilling((data as BillingRow | null) ?? null)
    setLoading(false)
  }, [user])

  // Vault renewals and cancellations happen on PayPal, so check its status
  // with PayPal once per visit and reload the row if anything changed.
  const syncedFor = useRef<string | null>(null)
  useEffect(() => {
    const subscriptionId = billing?.paypal_subscription_id
    if (!supabase || !subscriptionId || syncedFor.current === subscriptionId) return
    syncedFor.current = subscriptionId
    void supabase.functions.invoke('confirm-checkout', { method: 'POST', body: { sync: true } }).then(({ error }) => { if (!error) void refresh() })
  }, [billing?.paypal_subscription_id, refresh])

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
  const plan: BillingPlan = ['active', 'trialing'].includes(billing?.subscription_status ?? '') ? 'vault' : billing?.recovery_owned ? 'recovery' : 'free'
  const value = useMemo(() => ({ plan, billing, loading, refresh, startCheckout, openPortal }), [billing, loading, openPortal, plan, refresh, startCheckout])
  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>
}

export function useBilling() {
  const value = useContext(BillingContext)
  if (!value) throw new Error('useBilling must be used inside BillingProvider')
  return value
}
