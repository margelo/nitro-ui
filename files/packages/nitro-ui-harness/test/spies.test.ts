import { afterEach, describe, expect, test } from 'bun:test'
import { isMock, restoreAllMocks, spyOn } from '../src/mock'

afterEach(() => restoreAllMocks())

describe('restoreAllMocks with repeated spies', () => {
  test('own method spied twice is restored to the original', () => {
    const greet = () => 'original'
    const target = { greet: greet }
    spyOn(target, 'greet').mockReturnValue('first')
    spyOn(target, 'greet').mockReturnValue('second')
    expect(target.greet()).toBe('second')
    restoreAllMocks()
    expect(isMock(target.greet)).toBe(false)
    expect(target.greet).toBe(greet)
    expect(target.greet()).toBe('original')
  })

  test('own method spied three times is restored to the original', () => {
    const greet = () => 'original'
    const target = { greet: greet }
    spyOn(target, 'greet')
    spyOn(target, 'greet')
    spyOn(target, 'greet')
    restoreAllMocks()
    expect(target.greet).toBe(greet)
  })

  test('prototype method spied twice on an instance removes the own property', () => {
    class Greeter { greet() { return 'proto' } }
    const g = new Greeter()
    spyOn(g, 'greet').mockReturnValue('first')
    spyOn(g, 'greet').mockReturnValue('second')
    expect(g.greet()).toBe('second')
    restoreAllMocks()
    expect(Object.hasOwn(g, 'greet')).toBe(false)
    expect(g.greet).toBe(Greeter.prototype.greet)
    expect(g.greet()).toBe('proto')
  })

  test('interleaved spies on two objects are both restored', () => {
    const fa = () => 'a'
    const fb = () => 'b'
    const a = { f: fa }
    const b = { f: fb }
    spyOn(a, 'f')
    spyOn(b, 'f')
    spyOn(a, 'f')
    spyOn(b, 'f')
    restoreAllMocks()
    expect(a.f).toBe(fa)
    expect(b.f).toBe(fb)
  })

  test('manual mockRestore of the second spy, then a third spy, then restoreAllMocks', () => {
    const greet = () => 'original'
    const target = { greet: greet }
    spyOn(target, 'greet')
    const second = spyOn(target, 'greet')
    second.mockRestore()
    spyOn(target, 'greet')
    restoreAllMocks()
    expect(isMock(target.greet)).toBe(false)
    expect(target.greet).toBe(greet)
  })

  test('manual mockRestore of the first spy, then restoreAllMocks', () => {
    const greet = () => 'original'
    const target = { greet: greet }
    const first = spyOn(target, 'greet')
    spyOn(target, 'greet')
    first.mockRestore()
    restoreAllMocks()
    expect(target.greet).toBe(greet)
  })

  test('single spy still restored and call passes through', () => {
    const target = { greet: (x: number) => x + 1 }
    const original = target.greet
    const spy = spyOn(target, 'greet')
    expect(target.greet(1)).toBe(2)
    expect(spy.mock.calls).toEqual([[1]])
    restoreAllMocks()
    expect(target.greet).toBe(original)
  })
})
