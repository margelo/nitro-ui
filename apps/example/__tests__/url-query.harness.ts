import { expect, it } from 'nitro-ui-harness'

it('keeps URL queries live across writes, replacements and opaque URL fragments', () => {
  const url = new URL('data:,example#part')
  const params = url.searchParams
  params.append('q', 'a b')
  expect(url.href).toBe('data:,example?q=a+b#part')
  params.set('q', 'one')
  url.hash = 'next'
  expect(url.href).toBe('data:,example?q=one#next')
  params.delete('q')
  expect(url.href).toBe('data:,example#next')
  params.append('pending', 'old')
  url.href = 'https://example.test/?x=1'
  expect(url.searchParams).toBe(params)
  expect(params.toString()).toBe('x=1')
  const fields = new URLSearchParams({ '\ud800': 'first', '\ufffd': 'last' })
  expect(fields.toString()).toBe('%EF%BF%BD=last')
})
