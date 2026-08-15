import { describe, expect, it } from 'vitest'

import { buildPrintPageUrl } from '@/lib/print-page-url'

describe('buildPrintPageUrl', () => {
  it('uses the supplied browser origin for KOT print pages', () => {
    expect(buildPrintPageUrl('/print/kot', 'abc 123', 'https://app.orderdeskpos.in')).toBe(
      'https://app.orderdeskpos.in/print/kot?token=abc+123'
    )
  })

  it('uses the supplied browser origin for receipt print pages', () => {
    expect(buildPrintPageUrl('/print/receipt', 'token.value', 'https://cafe-pos-app-chi.vercel.app')).toBe(
      'https://cafe-pos-app-chi.vercel.app/print/receipt?token=token.value'
    )
  })
})
