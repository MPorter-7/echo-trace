import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const legalPages = readFileSync(new URL('./LegalPages.tsx', import.meta.url), 'utf8')

describe('Public legal pages', () => {
  it('discloses that legal review is still pending', () => {
    expect(legalPages).toMatch(/pending legal review/i)
  })

  it('publishes privacy content covering local email-history and saved-login imports', () => {
    expect(legalPages).toContain('Email-history and saved-login imports')
    expect(legalPages).toContain('locally in your browser')
    expect(legalPages).not.toContain('gmail.readonly')
    expect(legalPages).toContain('Data retention')
    expect(legalPages).toContain('support@echo-trace.com')
  })
})
