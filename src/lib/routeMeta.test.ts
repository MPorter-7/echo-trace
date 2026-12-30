import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HOME_TITLE, ROUTE_META, applyRouteMeta } from '../../scripts/route-meta.mjs'

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
const template = read('index.html')

describe('Public page search details', () => {
  it('keeps the homepage title in step with index.html', () => {
    expect(template).toContain(`<title>${HOME_TITLE.replaceAll('&', '&amp;')}</title>`)
  })

  it.each(Object.keys(ROUTE_META))('gives %s its own address, rewrite and sitemap entry', (route) => {
    const html = applyRouteMeta(template, route)
    const url = `https://www.echo-trace.com${route}`
    expect(html).toContain(`<link rel="canonical" href="${url}" />`)
    expect(html).toContain('https://www.echo-trace.com/og-image.png')
    expect(html).not.toContain(HOME_TITLE.replaceAll('&', '&amp;'))
    expect(read('public/sitemap.xml')).toContain(`<loc>${url}</loc>`)
    const { rewrites } = JSON.parse(read('vercel.json')) as { rewrites: { source: string; destination: string }[] }
    expect(rewrites).toContainEqual({ source: route, destination: `${route}/index.html` })
  })
})
