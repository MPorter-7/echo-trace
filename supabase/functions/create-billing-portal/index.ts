import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { adminClient, assertRequest, authenticatedUser, corsHeaders, HttpError, json } from '../_shared/billing.ts'
import { paypalSiteBase } from '../_shared/paypal.ts'

// Vault is a PayPal subscription, so it is managed or canceled on PayPal's
// automatic payments page. EchoTrace picks up the change on the next sync.
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
  try {
    assertRequest(request)
    const user = await authenticatedUser(request)
    const { data } = await adminClient().from('billing_entitlements').select('paypal_subscription_id').eq('user_id', user.id).maybeSingle()
    if (!data?.paypal_subscription_id) throw new HttpError(404, 'No subscription was found.')
    return json(request, 200, { url: `${paypalSiteBase()}/myaccount/autopay/` })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    console.error('create-billing-portal failed', error instanceof Error ? error.message : 'Unknown error')
    return json(request, status, { error: error instanceof HttpError ? error.message : 'Billing settings could not be opened.' })
  }
})
