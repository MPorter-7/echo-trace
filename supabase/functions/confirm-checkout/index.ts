import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { adminClient, assertRequest, authenticatedUser, corsHeaders, HttpError, json } from '../_shared/billing.ts'
import { CURRENCY, paypal, type PayPalSubscription, RECOVERY_PRICE, subscriptionFields, vaultPlanId } from '../_shared/paypal.ts'

type Order = {
  id: string
  status: string
  purchase_units?: {
    custom_id?: string
    amount?: { currency_code?: string; value?: string }
    payments?: { captures?: { status?: string; amount?: { currency_code?: string; value?: string } }[] }
  }[]
}

const idPattern = /^[A-Za-z0-9-]{6,64}$/

// Checks a PayPal payment with PayPal itself before unlocking anything.
//   { plan: 'recovery', token }           -> capture the one-time order
//   { plan: 'vault', subscription_id }    -> confirm the monthly subscription
//   { sync: true }                        -> refresh Vault status (renewals, cancels)
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
  try {
    assertRequest(request)
    const user = await authenticatedUser(request)
    const body = await request.json() as { plan?: string; token?: string; subscription_id?: string; sync?: boolean }
    const admin = adminClient()
    const { data: row } = await admin.from('billing_entitlements').select('paypal_subscription_id,current_period_end').eq('user_id', user.id).maybeSingle()

    if (body.sync) {
      if (!row?.paypal_subscription_id) return json(request, 200, { synced: false })
      const subscription = await paypal<PayPalSubscription>(`/v1/billing/subscriptions/${encodeURIComponent(row.paypal_subscription_id)}`)
      if (subscription.custom_id !== user.id) throw new HttpError(403, 'This subscription does not belong to your account.')
      const { error } = await admin.from('billing_entitlements').update(subscriptionFields(subscription, row.current_period_end)).eq('user_id', user.id)
      if (error) throw new HttpError(500, 'Your access could not be updated.')
      return json(request, 200, { synced: true })
    }

    if (body.plan === 'recovery') {
      if (!body.token || !idPattern.test(body.token)) throw new HttpError(400, 'A valid PayPal payment is required.')
      let order = await paypal<Order>(`/v2/checkout/orders/${body.token}`)
      if (order.purchase_units?.[0]?.custom_id !== user.id) throw new HttpError(403, 'This payment does not belong to your account.')
      if (order.status === 'APPROVED') {
        order = await paypal<Order>(`/v2/checkout/orders/${body.token}/capture`, { method: 'POST', body: {}, requestId: `echotrace-capture-${body.token}` })
      }
      const unit = order.purchase_units?.[0]
      const capture = unit?.payments?.captures?.[0]
      if (order.status !== 'COMPLETED' || capture?.status !== 'COMPLETED') throw new HttpError(409, 'PayPal has not confirmed this payment yet.')
      if (capture.amount?.currency_code !== CURRENCY || capture.amount?.value !== RECOVERY_PRICE) throw new HttpError(400, 'This payment does not match the Recovery price.')
      const { error } = await admin.from('billing_entitlements').upsert({
        user_id: user.id, payment_provider: 'paypal', paypal_order_id: order.id, recovery_owned: true, recovery_purchased_at: new Date().toISOString(),
      }, { onConflict: 'user_id' })
      if (error) throw new HttpError(500, 'Your access could not be updated.')
      return json(request, 200, { plan: 'recovery' })
    }

    if (body.plan === 'vault') {
      if (!body.subscription_id || !idPattern.test(body.subscription_id)) throw new HttpError(400, 'A valid PayPal subscription is required.')
      const subscription = await paypal<PayPalSubscription>(`/v1/billing/subscriptions/${body.subscription_id}`)
      if (subscription.custom_id !== user.id) throw new HttpError(403, 'This subscription does not belong to your account.')
      if (subscription.plan_id !== await vaultPlanId(admin)) throw new HttpError(400, 'This subscription is not for Vault.')
      if (subscription.status !== 'ACTIVE') throw new HttpError(409, 'PayPal has not started this subscription yet.')
      const { error } = await admin.from('billing_entitlements').upsert({
        user_id: user.id, payment_provider: 'paypal', paypal_subscription_id: subscription.id, ...subscriptionFields(subscription, null),
      }, { onConflict: 'user_id' })
      if (error) throw new HttpError(500, 'Your access could not be updated.')
      return json(request, 200, { plan: 'vault' })
    }

    throw new HttpError(400, 'Choose a valid plan.')
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    console.error('confirm-checkout failed', error instanceof Error ? error.message : 'Unknown error')
    return json(request, status, { error: error instanceof HttpError ? error.message : 'Payment could not be confirmed.' })
  }
})
