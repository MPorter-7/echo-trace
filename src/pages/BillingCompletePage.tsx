import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useBilling } from '../billing/BillingContext'
import { PlanButton } from '../billing/PlanButton'
import { primaryButtonClass } from '../components/FormFields'
import { supabase } from '../lib/supabase'

export function BillingCompletePage() {
  const [params] = useSearchParams()
  const { plan, refresh } = useBilling()
  const [message, setMessage] = useState('Confirming your payment with PayPal…')
  const requestedPlan = params.get('plan')
  // PayPal sends buyers back with token (Recovery) or subscription_id (Vault).
  const paymentId = params.get('subscription_id') ?? params.get('token')
  const fromPayPal = params.get('provider') === 'paypal' && Boolean(paymentId)
  // A plan chosen before sign-up still has to go through the purchase-terms
  // consent step; create-checkout rejects requests without consentedAt.
  const pendingPlan = !fromPayPal && (requestedPlan === 'recovery' || requestedPlan === 'vault') ? requestedPlan : null

  useEffect(() => {
    const requested = params.get('plan')
    if (!fromPayPal && (requested === 'recovery' || requested === 'vault')) {
      window.localStorage.removeItem('echotrace_pending_plan')
      setMessage(requested === 'vault' ? 'Continue to your Vault plan' : 'Continue to your Recovery purchase')
      return
    }
    if (!fromPayPal || (requested !== 'recovery' && requested !== 'vault')) { setMessage('No payment was found.'); return }

    let cancelled = false
    const body = requested === 'recovery' ? { plan: 'recovery', token: params.get('token') } : { plan: 'vault', subscription_id: params.get('subscription_id') }
    const confirm = async () => {
      // PayPal can take a few seconds to start a new subscription, so retry briefly.
      for (let attempt = 0; attempt < 8 && !cancelled; attempt += 1) {
        if (!supabase) return
        const { data, error } = await supabase.functions.invoke('confirm-checkout', { method: 'POST', body })
        if (!error && (data as { pending?: boolean } | null)?.pending) {
          // PayPal took the payment but is still holding it. EchoTrace checks
          // again on later visits and unlocks Recovery once PayPal clears it.
          setMessage('PayPal is still processing your payment. Recovery unlocks by itself once PayPal clears it, usually within a few days.')
          await refresh()
          return
        }
        if (!error) { await refresh(); return }
        await new Promise((resolve) => window.setTimeout(resolve, 2000))
      }
      if (!cancelled) setMessage('We could not confirm this payment yet. If PayPal charged you, your access will update shortly, or contact support.')
    }
    void confirm()
    return () => { cancelled = true }
  }, [fromPayPal, params, refresh])

  useEffect(() => {
    if (plan !== 'free' && fromPayPal) setMessage(`${plan === 'vault' ? 'Vault' : 'Recovery'} is now active.`)
  }, [fromPayPal, plan])

  return <main className="grid min-h-screen place-items-center bg-bone px-5"><div className="max-w-lg border border-ink/10 bg-white p-8 text-center"><p className="text-label uppercase text-gold">Secure billing</p><h1 className="mt-3 text-3xl font-semibold">{message}</h1><p className="mt-4 text-body-s text-ink/60">Access is granted only after EchoTrace confirms the payment directly with PayPal.</p>{pendingPlan && <PlanButton plan={pendingPlan} className={`${primaryButtonClass} mt-7`}>Review terms and continue</PlanButton>}<Link to="/dashboard" className="mt-7 inline-flex rounded-pill bg-ink px-6 py-3 text-body-s font-semibold text-bone">Go to dashboard</Link></div></main>
}
