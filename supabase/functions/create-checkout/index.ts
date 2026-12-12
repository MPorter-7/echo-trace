import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { adminClient, assertRequest, authenticatedUser, corsHeaders, HttpError, json } from '../_shared/billing.ts'
import { captureState, CURRENCY, link, paypal, paypalMode, type PayPalSubscription, PENDING_VAULT_REUSE_MS, RECOVERY_PRICE, vaultPlanId } from '../_shared/paypal.ts'

// Reads an earlier PayPal payment; a payment PayPal no longer knows is treated as gone.
async function lookup<T>(path: string): Promise<T | null> {
  try { return await paypal<T>(path) }
  catch (error) { if (error instanceof HttpError && error.status === 404) return null; throw error }
}

// Starts a PayPal checkout and returns the PayPal page to send the buyer to.
// Nothing is unlocked here; confirm-checkout checks the payment with PayPal first.
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
  try {
    assertRequest(request)
    const user = await authenticatedUser(request)
    const { plan, consentedAt } = await request.json() as { plan?: string; consentedAt?: string }
    if (!consentedAt || Number.isNaN(Date.parse(consentedAt))) throw new HttpError(400, 'Please review and accept the purchase terms before checkout.')
    if (plan !== 'recovery' && plan !== 'vault') throw new HttpError(400, 'Choose a valid plan.')

    const siteUrl = Deno.env.get('SITE_URL') ?? 'https://www.echo-trace.com'
    const returnUrl = `${siteUrl}/billing/complete?provider=paypal&plan=${plan}`
    const cancelUrl = `${siteUrl}/#pricing`
    const admin = adminClient()
    const { data: billing } = await admin.from('billing_entitlements')
      .select('recovery_owned,subscription_status,paypal_order_id,paypal_pending_subscription_id,paypal_pending_started_at,paypal_checkout_attempt')
      .eq('user_id', user.id).maybeSingle()
    if (plan === 'recovery' && billing?.recovery_owned) throw new HttpError(409, 'Recovery is already unlocked.')
    if (plan === 'vault' && ['active', 'trialing'].includes(billing?.subscription_status ?? '')) throw new HttpError(409, 'Vault is already active.')

    // A Recovery payment PayPal is still holding (for example an eCheck or a
    // review) must not be paid twice. It unlocks by itself once PayPal settles it.
    if (plan === 'recovery' && billing?.paypal_order_id) {
      const earlier = await lookup<{ purchase_units?: { payments?: { captures?: { status?: string }[] } }[] }>(`/v2/checkout/orders/${encodeURIComponent(billing.paypal_order_id)}`)
      const state = captureState(earlier?.purchase_units?.[0]?.payments?.captures?.[0]?.status)
      if (state === 'pending' || state === 'completed') throw new HttpError(409, 'PayPal is still finishing your earlier Recovery payment. Recovery unlocks by itself once it clears.')
    }

    const { error: consentError } = await admin.from('billing_entitlements').upsert({ user_id: user.id, billing_consent_at: new Date(consentedAt).toISOString() }, { onConflict: 'user_id' })
    if (consentError) throw new HttpError(500, 'Your purchase could not be started.')

    if (plan === 'recovery') {
      const order = await paypal<{ links: { href: string; rel: string }[] }>('/v2/checkout/orders', {
        method: 'POST',
        body: {
          intent: 'CAPTURE',
          purchase_units: [{
            reference_id: 'recovery',
            custom_id: user.id,
            description: 'EchoTrace Recovery (one-time purchase)',
            amount: { currency_code: CURRENCY, value: RECOVERY_PRICE },
          }],
          payment_source: {
            paypal: {
              experience_context: {
                brand_name: 'EchoTrace',
                user_action: 'PAY_NOW',
                shipping_preference: 'NO_SHIPPING',
                return_url: returnUrl,
                cancel_url: cancelUrl,
              },
            },
          },
        },
      })
      return json(request, 200, { url: link(order.links, 'payer-action', 'approve') })
    }

    // Vault: reuse a checkout that was started recently and not yet approved, so
    // two tabs or a second click cannot create two monthly subscriptions.
    if (billing?.paypal_pending_subscription_id) {
      const pending = await lookup<PayPalSubscription>(`/v1/billing/subscriptions/${encodeURIComponent(billing.paypal_pending_subscription_id)}`)
      if (pending && pending.custom_id === user.id) {
        if (pending.status === 'APPROVED' || pending.status === 'ACTIVE') {
          throw new HttpError(409, 'Your Vault payment is already going through with PayPal. Please refresh this page in a minute.')
        }
        const startedAt = Date.parse(billing.paypal_pending_started_at ?? '')
        const approve = pending.links?.find((item) => item.rel === 'approve')?.href
        if (pending.status === 'APPROVAL_PENDING' && approve && Date.now() - startedAt < PENDING_VAULT_REUSE_MS) {
          return json(request, 200, { url: approve })
        }
      }
    }

    // Each new Vault checkout gets the next attempt number. Two requests that
    // arrive together share it, and the same PayPal request id makes PayPal
    // return one subscription for both instead of creating two.
    const attempt = (billing?.paypal_checkout_attempt ?? 0) + 1
    const subscription = await paypal<PayPalSubscription>('/v1/billing/subscriptions', {
      method: 'POST',
      requestId: `echotrace-vault-${paypalMode()}-${user.id}-${attempt}`,
      body: {
        plan_id: await vaultPlanId(admin),
        custom_id: user.id,
        subscriber: user.email ? { email_address: user.email } : undefined,
        application_context: {
          brand_name: 'EchoTrace',
          user_action: 'SUBSCRIBE_NOW',
          shipping_preference: 'NO_SHIPPING',
          return_url: returnUrl,
          cancel_url: cancelUrl,
        },
      },
    })
    const url = link(subscription.links, 'approve')
    if (subscription.id !== billing?.paypal_pending_subscription_id) {
      const { error: pendingError } = await admin.from('billing_entitlements').update({
        paypal_pending_subscription_id: subscription.id,
        paypal_pending_started_at: new Date().toISOString(),
        paypal_checkout_attempt: attempt,
      }).eq('user_id', user.id)
      if (pendingError) throw new HttpError(500, 'Your purchase could not be started.')
    }
    return json(request, 200, { url })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    console.error('create-checkout failed', error instanceof Error ? error.message : 'Unknown error')
    return json(request, status, { error: error instanceof HttpError ? error.message : 'Checkout could not be started.' })
  }
})
