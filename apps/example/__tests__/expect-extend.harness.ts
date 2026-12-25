import { describe, expect, it, type CustomMatcherContext } from 'nitro-ui-harness'

declare module 'nitro-ui-harness' {
  interface CustomMatchers<R> {
    toBeWithin(low: number, high: number): R
    toEqualValue(expected: unknown): R
  }
}

const contexts: Pick<CustomMatcherContext, 'isNot' | 'promise'>[] = []

expect.extend({
  toBeWithin(received: number, low: number, high: number) {
    contexts.push({ isNot: this.isNot, promise: this.promise })
    return {
      pass: received >= low && received <= high,
      message: () => `Expected ${this.utils.printReceived(received)} ${this.isNot ? 'not ' : ''}to be within ${low} and ${high}`,
    }
  },
  toEqualValue(received: unknown, expected: unknown) {
    return { pass: this.equals(received, expected), message: () => `Expected ${this.utils.printExpected(expected)}` }
  },
})

describe('expect.extend', () => {
  it('passes, inverts and reports the message of the matcher', () => {
    expect(5).toBeWithin(1, 10)
    expect(50).not.toBeWithin(1, 10)
    expect(() => expect(50).toBeWithin(1, 10)).toThrow('Expected 50 to be within 1 and 10')
    expect(() => expect(5).not.toBeWithin(1, 10)).toThrow('Expected 5 not to be within 1 and 10')
  })

  it('awaits .resolves and .rejects before the matcher runs', async () => {
    contexts.length = 0
    await expect(Promise.resolve(5)).resolves.toBeWithin(1, 10)
    await expect(Promise.reject(50)).rejects.not.toBeWithin(1, 10)
    const failure = expect(Promise.resolve(50)).resolves.toBeWithin(1, 10)
    await expect(failure).rejects.toThrow('Expected 50 to be within 1 and 10')
    expect(contexts).toEqual([
      { isNot: false, promise: 'resolves' },
      { isNot: true, promise: 'rejects' },
      { isNot: false, promise: 'resolves' },
    ])
  })

  it('compares with asymmetric matchers through this.equals', () => {
    expect({ id: 1, name: 'Ada' }).toEqualValue({ id: expect.any(Number), name: 'Ada' })
    expect({ id: '1' }).not.toEqualValue({ id: expect.any(Number) })
  })

  it('counts towards expect.assertions', () => {
    expect.assertions(2)
    expect(5).toBeWithin(1, 10)
    expect(5).toEqualValue(5)
  })

  it('replaces its own matchers, but not built-in ones', () => {
    const matcher = () => ({ pass: true, message: () => '' })
    expect.extend({ toEqualValue: matcher })
    expect(1).toEqualValue(2)
    expect(() => expect.extend({ toBe: matcher })).toThrow('cannot replace the built-in "toBe"')
    expect(() => expect.extend({ not: matcher })).toThrow('cannot replace the built-in "not"')
  })
})
