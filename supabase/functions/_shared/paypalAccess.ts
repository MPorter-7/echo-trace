// Pure helpers (no network, no Deno) so they can be checked on their own.

export type PayPalSubscription = {
  id: string
  plan_id: string
  status: 'APPROVAL_PENDING' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED'
  custom_id?: string
  create_time?: string
  links?: { href: string; rel: string }[]
  billing_info?: { next_billing_time?: string; last_payment?: { time?: string } }
}

function oneMonthAfter(time: string) {
  const date = new Date(time)
  date.setUTCMonth(date.getUTCMonth() + 1)
  return date.toISOString()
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
