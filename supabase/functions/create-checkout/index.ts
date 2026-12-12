import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { adminClient, assertRequest, authenticatedUser, corsHeaders, HttpError, json } from '../_shared/billing.ts'
import { CURRENCY, link, paypal, RECOVERY_PRICE, vaultPlanId } from '../_shared/paypal.ts'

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
    const { data: billing } = await admin.from('billing_entitlements').select('recovery_owned,subscription_status').eq('user_id', user.id).maybeSingle()
    if (plan === 'recovery' && billing?.recovery_owned) throw new HttpError(409, 'Recovery is already unlocked.')
    if (plan === 'vault' && ['active', 'trialing'].includes(billing?.subscription_status ?? '')) throw new HttpError(409, 'Vault is already active.')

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

    const subscription = await paypal<{ links: { href: string; rel: string }[] }>('/v1/billing/subscriptions', {
      method: 'POST',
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
    return json(request, 200, { url: link(subscription.links, 'approve') })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    console.error('create-checkout failed', error instanceof Error ? error.message : 'Unknown error')
    return json(request, status, { error: error instanceof HttpError ? error.message : 'Checkout could not be started.' })
  }
})
