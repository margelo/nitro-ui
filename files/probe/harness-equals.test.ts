import { describe, expect, test } from 'bun:test'
import { equals, matchesObject } from '../packages/nitro-ui-harness/src/equals.ts'
import { AsymmetricMatcher } from '../packages/nitro-ui-harness/src/asymmetric.ts'

const bytes = (...v: number[]) => new Uint8Array(v).buffer
const strict = (a: unknown, b: unknown) => equals(a, b, true)
const loose = (a: unknown, b: unknown) => equals(a, b)

describe('binary (PR claims)', () => {
  test('AB different bytes: toEqual pass, toStrictEqual fail, toMatchObject pass', () => {
    expect(loose(bytes(1, 2), bytes(1, 3))).toBe(true)
    expect(strict(bytes(1, 2), bytes(1, 3))).toBe(false)
    expect(matchesObject(bytes(1, 2), bytes(1, 3))).toBe(true)
  })
  test('AB different length strict fails', () => {
    expect(strict(bytes(1, 2), bytes(1, 2, 3))).toBe(false)
  })
  test('DataView different bytes strict fails', () => {
    expect(strict(new DataView(bytes(1, 2)), new DataView(bytes(1, 3)))).toBe(false)
  })
  test('AB same bytes strict passes', () => {
    expect(strict(bytes(1, 2), bytes(1, 2))).toBe(true)
    expect(strict(bytes(), bytes())).toBe(true)
  })
  test('DataView subrange compares only covered bytes', () => {
    expect(strict(new DataView(bytes(9, 1, 2, 7), 1, 2), new DataView(bytes(8, 1, 2, 6), 1, 2))).toBe(true)
    expect(strict(new DataView(bytes(9, 1, 2, 7), 1, 2), new DataView(bytes(9, 1, 3, 7), 1, 2))).toBe(false)
  })
  test('AB vs DataView same bytes strict fails', () => {
    expect(strict(bytes(1, 2), new DataView(bytes(1, 2)))).toBe(false)
  })
})

describe('binary (edge cases)', () => {
  test('nested AB in object/array strict', () => {
    expect(strict({ b: bytes(1) }, { b: bytes(2) })).toBe(false)
    expect(strict([bytes(1)], [bytes(1)])).toBe(true)
    expect(loose({ b: bytes(1) }, { b: bytes(2) })).toBe(true)
  })
  test('AB as Map value strict', () => {
    expect(strict(new Map([['k', bytes(1)]]), new Map([['k', bytes(2)]]))).toBe(false)
    expect(strict(new Map([['k', bytes(1)]]), new Map([['k', bytes(1)]]))).toBe(true)
  })
  test('asymmetric matcher against AB strict still used', () => {
    const any = new AsymmetricMatcher('anything', (v) => v != null)
    expect(strict(bytes(1), any)).toBe(true)
  })
  test('typed arrays unaffected', () => {
    expect(strict(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false)
    expect(strict(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true)
  })
})

describe('Map (PR claims)', () => {
  test('equal object keys pass all three', () => {
    const a = () => new Map([[{ id: 1 }, 'a']])
    expect(loose(a(), a())).toBe(true)
    expect(strict(a(), a())).toBe(true)
    expect(matchesObject(a(), a())).toBe(true)
  })
  test('equal keys different values fail', () => {
    expect(loose(new Map([[{ id: 1 }, 'a']]), new Map([[{ id: 1 }, 'b']]))).toBe(false)
    expect(strict(new Map([[{ id: 1 }, 'a']]), new Map([[{ id: 1 }, 'b']]))).toBe(false)
  })
  test('different keys fail', () => {
    expect(loose(new Map([[{ id: 1 }, 'a']]), new Map([[{ id: 2 }, 'a']]))).toBe(false)
  })
})

describe('Map (edge cases)', () => {
  test('same-identity key, different value, fails', () => {
    const k = { id: 1 }
    expect(loose(new Map([[k, { x: 1 }]]), new Map([[k, { x: 2 }]]))).toBe(false)
  })
  test('multiple object keys in different order', () => {
    const a = new Map<unknown, string>([[{ id: 1 }, 'a'], [{ id: 2 }, 'b']])
    const b = new Map<unknown, string>([[{ id: 2 }, 'b'], [{ id: 1 }, 'a']])
    expect(loose(a, b)).toBe(true)
    const c = new Map<unknown, string>([[{ id: 2 }, 'a'], [{ id: 1 }, 'b']])
    expect(loose(a, c)).toBe(false)
  })
  test('nested Map key / array key', () => {
    expect(loose(new Map([[[1, 2], 'x']]), new Map([[[1, 2], 'x']]))).toBe(true)
    expect(loose(new Map([[new Map([[1, 2]]), 'x']]), new Map([[new Map([[1, 2]]), 'x']]))).toBe(true)
  })
  test('strict mode key with undefined prop vs missing', () => {
    expect(strict(new Map([[{ a: 1, b: undefined }, 'x']]), new Map([[{ a: 1 }, 'x']]))).toBe(false)
    expect(loose(new Map([[{ a: 1, b: undefined }, 'x']]), new Map([[{ a: 1 }, 'x']]))).toBe(true)
  })
  test('asymmetric matcher as expected key', () => {
    const any = new AsymmetricMatcher('anything', (v) => v != null)
    expect(loose(new Map([[{ id: 1 }, 'a']]), new Map([[any, 'a']]))).toBe(true)
    expect(loose(new Map([[{ id: 1 }, 'a']]), new Map([[any, 'b']]))).toBe(false)
  })
  test('cyclic Map value terminates', () => {
    const a: Map<unknown, unknown> = new Map()
    a.set({ id: 1 }, a)
    const b: Map<unknown, unknown> = new Map()
    b.set({ id: 1 }, b)
    expect(loose(a, b)).toBe(true)
  })
  test('primitive keys still work and NaN key', () => {
    expect(loose(new Map([[NaN, 1]]), new Map([[NaN, 1]]))).toBe(true)
    expect(loose(new Map([['a', 1]]), new Map([['a', 2]]))).toBe(false)
  })
  test('info: duplicate-equal keys (Jest also one-directional)', () => {
    const a = new Map<unknown, string>([[{ id: 1 }, 'a'], [{ id: 1 }, 'a']])
    const b = new Map<unknown, string>([[{ id: 1 }, 'a'], [{ id: 2 }, 'a']])
    console.log('INFO dup-keys a vs b =', loose(a, b), ' b vs a =', loose(b, a))
  })
  test('perf: 2000 object-key map compares in reasonable time', () => {
    const mk = () => new Map(Array.from({ length: 2000 }, (_, i) => [{ id: i }, i] as [unknown, number]))
    const t = performance.now()
    expect(loose(mk(), mk())).toBe(true)
    console.log('INFO perf ms =', Math.round(performance.now() - t))
  })
})
