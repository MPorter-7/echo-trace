// Pure helpers (no network, no Deno APIs) so they can be checked on their own.

export type PayPalSubscription = {
  id: string
  plan_id: string
  status: 'APPROVAL_PENDING' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED'
  custom_id?: string
  create_time?: string
  links?: { href: string; rel: string }[]
  billing_info?: { next_billing_time?: string; last_payment?: { time?: string } }
}

// One calendar month later, kept inside the target month: January 31 becomes
// February 28 (or 29), not March 3.
export function oneMonthAfter(time: string) {
  const date = new Date(time)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + 1)
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(day, lastDay))
  return date.toISOString()
}

// PayPal accepts a PayPal-Request-Id of at most 38 characters and recommends a
// UUID. A key that fits is sent as it is; a longer one is turned into a UUID made
// from its SHA-256 hash, so the same key always gives the same id and repeats
// are still recognised by PayPal.
export const PAYPAL_REQUEST_ID_MAX = 38
export async function paypalRequestId(key: string) {
  if (key.length <= PAYPAL_REQUEST_ID_MAX) return key
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
  const hex = Array.from(digest.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

function latest(...times: (string | null | undefined)[]) {
  const valid = times.filter((time): time is string => Boolean(time) && !Number.isNaN(Date.parse(time as string)))
  if (!valid.length) return null
  return valid.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a))
}

// Turns PayPal's subscription state into EchoTrace's entitlement fields.
// A canceled Vault keeps access until the end of the month already paid.
// The paid-through date is the latest of what we stored and what PayPal says
// was paid most recently, so a renewal we never saw still counts.
export function subscriptionFields(subscription: PayPalSubscription, storedPeriodEnd: string | null, now = Date.now()) {
  const nextBilling = subscription.billing_info?.next_billing_time ?? null
  const lastPayment = subscription.billing_info?.last_payment?.time
  const paidThrough = latest(storedPeriodEnd, lastPayment ? oneMonthAfter(lastPayment) : null)
  switch (subscription.status) {
    case 'ACTIVE':
      return { subscription_status: 'active', current_period_end: latest(nextBilling, paidThrough), cancel_at_period_end: false }
    case 'CANCELLED': {
      const stillPaid = paidThrough !== null && Date.parse(paidThrough) > now
      return { subscription_status: stillPaid ? 'active' : 'canceled', current_period_end: paidThrough, cancel_at_period_end: true }
    }
    case 'SUSPENDED':
      return { subscription_status: 'past_due', current_period_end: paidThrough, cancel_at_period_end: false }
    case 'EXPIRED':
      return { subscription_status: 'canceled', current_period_end: paidThrough, cancel_at_period_end: false }
    default:
      return { subscription_status: 'incomplete', current_period_end: storedPeriodEnd, cancel_at_period_end: false }
  }
}

// A started-but-unapproved Vault checkout is reused for this long, so two tabs
// (or a second click) send the buyer to the same PayPal subscription.
export const PENDING_VAULT_REUSE_MS = 3 * 60 * 60 * 1000

export type CaptureState = 'completed' | 'pending' | 'failed' | 'unknown'
export function captureState(status: string | undefined): CaptureState {
  if (status === 'COMPLETED') return 'completed'
  if (status === 'PENDING') return 'pending'
  if (status === 'DECLINED' || status === 'FAILED') return 'failed'
  return 'unknown'
}
