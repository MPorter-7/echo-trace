// `psl` ships its own types (types/index.d.ts) but its package.json
// "exports" map has no "types" condition, so TypeScript's bundler
// module resolution can't find them -- an upstream packaging bug, not
// a project config issue. This mirrors psl's real shape so the real
// `@types/psl` stub (which just points back at psl's own types) can be
// dropped instead of pinning to an older, unmaintained typings package.
declare module 'psl' {
  export type ParsedDomain = {
    input: string
    tld: string | null
    sld: string | null
    domain: string | null
    subdomain: string | null
    listed: boolean
  }

  export type ParseErrorResult = {
    input: string
    error: {
      code: string
      message: string
    }
  }

  export function parse(input: string): ParsedDomain | ParseErrorResult
  export function get(domain: string): string | null
  export function isValid(domain: string): boolean

  const psl: { parse: typeof parse; get: typeof get; isValid: typeof isValid }
  export default psl
}
