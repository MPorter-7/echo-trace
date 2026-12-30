// Search-engine details for public pages other than the homepage.
//
// vite.config.ts uses this to write dist/<route>/index.html during `vite build`,
// so each page has its own title, description and address even where the
// browser-based prerender step does not run (Vercel runs `vite build` only).
// When adding a route here, also add it to vercel.json and public/sitemap.xml.

const SITE = 'https://www.echo-trace.com'

// Must match the <title> in index.html.
export const HOME_TITLE = 'EchoTrace: Find Old Accounts & Recover Your Digital History'

export const ROUTE_META = {
  '/find-old-accounts': {
    title: 'How to Find Your Old Usernames and Forgotten Accounts | EchoTrace',
    description:
      'Seven free ways to find your old usernames and forgotten online accounts, using your email, saved passwords, and a few simple searches.',
    type: 'article',
  },
  '/privacy': {
    title: 'Privacy Notice | EchoTrace',
    description: 'How EchoTrace handles your information, including email and saved-login imports, service providers, retention, and deletion.',
  },
  '/terms': {
    title: 'Terms of Use | EchoTrace',
    description: 'The terms for using EchoTrace, a self-recovery tool for your own digital history.',
  },
  '/refunds': {
    title: 'Refund & Cancellation Policy | EchoTrace',
    description: 'How refunds and cancellations work for EchoTrace Recovery purchases and Vault subscriptions.',
  },
}

const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

export function applyRouteMeta(html, route) {
  const { title, description, type = 'website' } = ROUTE_META[route]
  const url = SITE + route
  const edits = [
    [/(<title>)[^<]*/, title],
    [/(<link\s+rel="canonical"\s+href=")[^"]*/, url],
    [/(<meta\s+name="description"\s+content=")[^"]*/, description],
    [/(<meta\s+property="og:type"\s+content=")[^"]*/, type],
    [/(<meta\s+property="og:url"\s+content=")[^"]*/, url],
    [/(<meta\s+property="og:title"\s+content=")[^"]*/, title],
    [/(<meta\s+property="og:description"\s+content=")[^"]*/, description],
    [/(<meta\s+name="twitter:title"\s+content=")[^"]*/, title],
    [/(<meta\s+name="twitter:description"\s+content=")[^"]*/, description],
  ]
  return edits.reduce((result, [pattern, value]) => {
    if (!pattern.test(result)) throw new Error(`Could not set ${pattern} for ${route}`)
    return result.replace(pattern, (_, start) => start + escapeHtml(value))
  }, html)
}
