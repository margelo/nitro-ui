import { expect, test } from 'bun:test'
import { Headers } from '../src/Headers'

test('forEach observes prototype overrides and reads each iterator once', () => {
  const original = Headers.prototype.entries
  const headers = new Headers({ a: 'initial' })
  const values: string[] = []
  try {
    Headers.prototype.entries = function* () { yield ['custom', 'override'] }
    headers.forEach((value) => values.push(value))
  } finally {
    Headers.prototype.entries = original
  }
  let reads = 0
  let closed = false
  Object.defineProperty(headers, Symbol.iterator, {
    get() {
      reads++
      return function* () {
        try {
          yield ['custom', 'getter']
        } finally {
          closed = true
        }
      }
    },
  })
  expect(() => headers.forEach((value) => {
    values.push(value)
    throw new Error('stop')
  })).toThrow('stop')
  expect(values).toEqual(['override', 'getter'])
  expect(reads).toBe(1)
  expect(closed).toBe(true)
})
