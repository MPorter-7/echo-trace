import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.100.0'
import { HttpError } from './billing.ts'

// PayPal settings come from Supabase Edge Function secrets:
//   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_MODE ("live" or "sandbox")
export const RECOVERY_PRICE = '19.99'
export const VAULT_PRICE = '7.99'
export const CURRENCY = 'USD'

export function paypalMode() {
  return (Deno.env.get('PAYPAL_MODE') ?? 'sandbox').toLowerCase() === 'live' ? 'live' : 'sandbox'
}

function apiBase() {
  return paypalMode() === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'
}

export function paypalSiteBase() {
  return paypalMode() === 'live' ? 'https://www.paypal.com' : 'https://www.sandbox.paypal.com'
}

let cachedToken: { value: string; expiresAt: number } | null = null

async function accessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value
  const clientId = Deno.env.get('PAYPAL_CLIENT_ID')
  const secret = Deno.env.get('PAYPAL_CLIENT_SECRET')
  if (!clientId || !secret) throw new HttpError(500, 'Payments are not set up yet.')
  const response = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`${clientId}:${secret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  })
  if (!response.ok) {
    console.error('paypal token failed', response.status)
    throw new HttpError(500, 'PayPal could not be reached. Please try again.')
  }
  const body = await response.json() as { access_token: string; expires_in: number }
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 }
  return body.access_token
}

export async function paypal<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown; requestId?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }
  if (init.requestId) headers['PayPal-Request-Id'] = init.requestId
  const response = await fetch(`${apiBase()}${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
  const text = await response.text()
  const data = text ? JSON.parse(text) : {}
  if (!response.ok) {
    console.error('paypal request failed', { path: path.replace(/[A-Z0-9-]{10,}/g, ':id'), status: response.status, name: data?.name, debugId: data?.debug_id })
    if (response.status === 404) throw new HttpError(404, 'PayPal could not find this payment.')
    if (response.status === 422) throw new HttpError(409, 'PayPal has not finished this payment yet.')
    throw new HttpError(502, 'PayPal could not complete the request. Please try again.')
  }
  return data as T
}

type Link = { href: string; rel: string }
export function link(links: Link[] | undefined, ...rels: string[]) {
  const found = links?.find((item) => rels.includes(item.rel))?.href
  if (!found) throw new HttpError(502, 'PayPal did not return a checkout page.')
  return found
}

// The Vault plan ($7.99 a month) is created in PayPal the first time it is needed,
// then remembered in billing_settings. PayPal-Request-Id keeps the create calls
// from making duplicates if two people start Vault at the same moment.
export async function vaultPlanId(admin: SupabaseClient) {
  const key = `paypal_vault_plan_id_${paypalMode()}`
  const { data } = await admin.from('billing_settings').select('value').eq('key', key).maybeSingle()
  if (data?.value) return data.value as string

  const product = await paypal<{ id: string }>('/v1/catalogs/products', {
    method: 'POST',
    requestId: `echotrace-vault-product-v1-${paypalMode()}`,
    body: { name: 'EchoTrace Vault', description: 'EchoTrace Vault monthly subscription', type: 'SERVICE', category: 'SOFTWARE', home_url: 'https://www.echo-trace.com' },
  })
  const plan = await paypal<{ id: string }>('/v1/billing/plans', {
    method: 'POST',
    requestId: `echotrace-vault-plan-v1-${paypalMode()}`,
    body: {
      product_id: product.id,
      name: 'EchoTrace Vault',
      description: 'Vault: $7.99 per month, renews monthly until canceled.',
      status: 'ACTIVE',
      billing_cycles: [{
        frequency: { interval_unit: 'MONTH', interval_count: 1 },
        tenure_type: 'REGULAR',
        sequence: 1,
        total_cycles: 0,
        pricing_scheme: { fixed_price: { value: VAULT_PRICE, currency_code: CURRENCY } },
      }],
      payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 1, setup_fee_failure_action: 'CANCEL' },
    },
  })
  const { error } = await admin.from('billing_settings').upsert({ key, value: plan.id, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw new HttpError(500, 'Billing settings could not be saved.')
  return plan.id
}

export type PayPalSubscription = {
  id: string
  plan_id: string
  status: 'APPROVAL_PENDING' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED'
  custom_id?: string
  billing_info?: { next_billing_time?: string; last_payment?: { time?: string } }
}

// Turns PayPal's subscription state into EchoTrace's entitlement fields.
// A canceled Vault keeps access until the end of the month already paid.
export function subscriptionFields(subscription: PayPalSubscription, storedPeriodEnd: string | null) {
  const nextBilling = subscription.billing_info?.next_billing_time ?? null
  const lastPayment = subscription.billing_info?.last_payment?.time
  const paidThrough = storedPeriodEnd ?? (lastPayment ? new Date(new Date(lastPayment).setMonth(new Date(lastPayment).getMonth() + 1)).toISOString() : null)
  switch (subscription.status) {
    case 'ACTIVE':
      return { subscription_status: 'active', current_period_end: nextBilling, cancel_at_period_end: false }
    case 'CANCELLED': {
      const stillPaid = paidThrough !== null && new Date(paidThrough).getTime() > Date.now()
      return { subscription_status: stillPaid ? 'active' : 'canceled', current_period_end: paidThrough, cancel_at_period_end: true }
    }
    case 'SUSPENDED':
      return { subscription_status: 'past_due', current_period_end: storedPeriodEnd, cancel_at_period_end: false }
    case 'EXPIRED':
      return { subscription_status: 'canceled', current_period_end: storedPeriodEnd, cancel_at_period_end: false }
    default:
      return { subscription_status: 'incomplete', current_period_end: storedPeriodEnd, cancel_at_period_end: false }
  }
}
