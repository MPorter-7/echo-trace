import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const legalPages = readFileSync(new URL('./LegalPages.tsx', import.meta.url), 'utf8')

describe('Public legal pages', () => {
  it('shows no draft or pending-review notice on the live pages', () => {
    expect(legalPages).not.toMatch(/pending legal review/i)
    expect(legalPages).not.toMatch(/before commercial launch/i)
  })

  it('publishes privacy content covering local email-history and saved-login imports', () => {
    expect(legalPages).toContain('Email-history and saved-login imports')
    expect(legalPages).toContain('locally in your browser')
    expect(legalPages).not.toContain('gmail.readonly')
    expect(legalPages).toContain('Data retention')
    expect(legalPages).toContain('support@echo-trace.com')
  })
})
