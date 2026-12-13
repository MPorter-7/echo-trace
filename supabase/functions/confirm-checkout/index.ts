import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.100.0'
import { adminClient, assertRequest, authenticatedUser, corsHeaders, HttpError, json } from '../_shared/billing.ts'
import { captureState, CURRENCY, paypal, type PayPalSubscription, RECOVERY_PRICE, subscriptionFields, vaultPlanId } from '../_shared/paypal.ts'

type Order = {
  id: string
  status: string
  purchase_units?: {
    custom_id?: string
    amount?: { currency_code?: string; value?: string }
    payments?: { captures?: { status?: string; amount?: { currency_code?: string; value?: string } }[] }
  }[]
}

type Row = {
  recovery_owned: boolean | null
  subscription_status: string | null
  paypal_order_id: string | null
  paypal_subscription_id: string | null
  paypal_pending_subscription_id: string | null
  current_period_end: string | null
}

const idPattern = /^[A-Za-z0-9-]{6,64}$/

async function lookup<T>(path: string): Promise<T | null> {
  try { return await paypal<T>(path) }
  catch (error) { if (error instanceof HttpError && error.status === 404) return null; throw error }
}

function recoveryCapture(order: Order, userId: string) {
  const unit = order.purchase_units?.[0]
  if (unit?.custom_id !== userId) throw new HttpError(403, 'This payment does not belong to your account.')
  const capture = unit?.payments?.captures?.[0]
  const state = captureState(capture?.status)
  if (state === 'completed' && order.status === 'COMPLETED') {
    if (capture?.amount?.currency_code !== CURRENCY || capture?.amount?.value !== RECOVERY_PRICE) throw new HttpError(400, 'This payment does not match the Recovery price.')
  }
  return state
}

async function grantRecovery(admin: SupabaseClient, userId: string, orderId: string) {
  const { error } = await admin.from('billing_entitlements').upsert({
    user_id: userId, payment_provider: 'paypal', paypal_order_id: orderId, recovery_owned: true, recovery_purchased_at: new Date().toISOString(),
  }, { onConflict: 'user_id' })
  if (error) throw new HttpError(500, 'Your access could not be updated.')
}

// Saves a Vault subscription as the account's Vault, unless the account already
// has a different Vault subscription that PayPal still bills. In that case the new
// one is canceled at PayPal so the buyer is never billed twice every month.
async function adoptVault(admin: SupabaseClient, userId: string, row: Row | null, subscription: PayPalSubscription) {
  const current = row?.paypal_subscription_id
  if (current && current !== subscription.id) {
    const existing = await lookup<PayPalSubscription>(`/v1/billing/subscriptions/${encodeURIComponent(current)}`)
    if (existing?.status === 'ACTIVE') {
      await paypal(`/v1/billing/subscriptions/${encodeURIComponent(subscription.id)}/cancel`, {
        method: 'POST', body: { reason: 'Duplicate EchoTrace Vault subscription' }, requestId: `echotrace-cancel-dup-${subscription.id}`,
      })
      console.error('duplicate vault subscription canceled', { userId })
      await admin.from('billing_entitlements').update({ paypal_pending_subscription_id: null }).eq('user_id', userId)
      throw new HttpError(409, 'You already have Vault. The extra PayPal subscription was canceled. Contact support if it charged you.')
    }
  }
  const { error } = await admin.from('billing_entitlements').upsert({
    user_id: userId,
    payment_provider: 'paypal',
    paypal_subscription_id: subscription.id,
    paypal_pending_subscription_id: null,
    ...subscriptionFields(subscription, current === subscription.id ? row?.current_period_end ?? null : null),
  }, { onConflict: 'user_id' })
  if (error) throw new HttpError(500, 'Your access could not be updated.')
}

// Checks a PayPal payment with PayPal itself before unlocking anything.
//   { plan: 'recovery', token }           -> capture the one-time order
//   { plan: 'vault', subscription_id }    -> confirm the monthly subscription
//   { sync: true }                        -> refresh everything PayPal may have changed:
//                                            Vault renewals and cancels, a Recovery
//                                            payment PayPal held and later settled, and
//                                            a Vault checkout approved without returning
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
  try {
    assertRequest(request)
    const user = await authenticatedUser(request)
    const body = await request.json() as { plan?: string; token?: string; subscription_id?: string; sync?: boolean }
    const admin = adminClient()
    const { data } = await admin.from('billing_entitlements')
      .select('recovery_owned,subscription_status,paypal_order_id,paypal_subscription_id,paypal_pending_subscription_id,current_period_end')
      .eq('user_id', user.id).maybeSingle()
    const row = data as Row | null

    if (body.sync) {
      let changed = false
      if (row?.paypal_order_id && !row.recovery_owned) {
        const order = await lookup<Order>(`/v2/checkout/orders/${encodeURIComponent(row.paypal_order_id)}`)
        const state = order ? recoveryCapture(order, user.id) : 'failed'
        if (state === 'completed') { await grantRecovery(admin, user.id, row.paypal_order_id); changed = true }
        if (state === 'failed') { await admin.from('billing_entitlements').update({ paypal_order_id: null }).eq('user_id', user.id); changed = true }
      }
      if (row?.paypal_subscription_id) {
        const subscription = await paypal<PayPalSubscription>(`/v1/billing/subscriptions/${encodeURIComponent(row.paypal_subscription_id)}`)
        if (subscription.custom_id !== user.id) throw new HttpError(403, 'This subscription does not belong to your account.')
        const { error } = await admin.from('billing_entitlements').update(subscriptionFields(subscription, row.current_period_end)).eq('user_id', user.id)
        if (error) throw new HttpError(500, 'Your access could not be updated.')
        changed = true
      }
      if (row?.paypal_pending_subscription_id && !['active', 'trialing'].includes(row.subscription_status ?? '')) {
        const pending = await lookup<PayPalSubscription>(`/v1/billing/subscriptions/${encodeURIComponent(row.paypal_pending_subscription_id)}`)
        if (pending && pending.custom_id === user.id && pending.status === 'ACTIVE' && pending.plan_id === await vaultPlanId(admin)) {
          await adoptVault(admin, user.id, row, pending)
          changed = true
        }
      }
      return json(request, 200, { synced: changed })
    }

    if (body.plan === 'recovery') {
      if (!body.token || !idPattern.test(body.token)) throw new HttpError(400, 'A valid PayPal payment is required.')
      let order = await paypal<Order>(`/v2/checkout/orders/${body.token}`)
      recoveryCapture(order, user.id)
      if (order.status === 'APPROVED') {
        order = await paypal<Order>(`/v2/checkout/orders/${body.token}/capture`, { method: 'POST', body: {}, requestId: `echotrace-capture-${body.token}` })
      }
      const state = recoveryCapture(order, user.id)
      if (state === 'pending') {
        // PayPal took the payment but is holding it (for example an eCheck or a
        // review). Remember the order; Recovery unlocks on a later visit once it clears.
        const { error } = await admin.from('billing_entitlements').upsert({ user_id: user.id, payment_provider: 'paypal', paypal_order_id: order.id }, { onConflict: 'user_id' })
        if (error) throw new HttpError(500, 'Your payment could not be saved.')
        return json(request, 202, { plan: 'recovery', pending: true })
      }
      if (state !== 'completed' || order.status !== 'COMPLETED') throw new HttpError(409, 'PayPal has not confirmed this payment yet.')
      await grantRecovery(admin, user.id, order.id)
      return json(request, 200, { plan: 'recovery' })
    }

    if (body.plan === 'vault') {
      if (!body.subscription_id || !idPattern.test(body.subscription_id)) throw new HttpError(400, 'A valid PayPal subscription is required.')
      const subscription = await paypal<PayPalSubscription>(`/v1/billing/subscriptions/${body.subscription_id}`)
      if (subscription.custom_id !== user.id) throw new HttpError(403, 'This subscription does not belong to your account.')
      if (subscription.plan_id !== await vaultPlanId(admin)) throw new HttpError(400, 'This subscription is not for Vault.')
      if (subscription.status !== 'ACTIVE') throw new HttpError(409, 'PayPal has not started this subscription yet.')
      await adoptVault(admin, user.id, row, subscription)
      return json(request, 200, { plan: 'vault' })
    }

    throw new HttpError(400, 'Choose a valid plan.')
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    console.error('confirm-checkout failed', error instanceof Error ? error.message : 'Unknown error')
    return json(request, status, { error: error instanceof HttpError ? error.message : 'Payment could not be confirmed.' })
  }
})
