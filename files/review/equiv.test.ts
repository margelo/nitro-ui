import { test, expect } from 'bun:test'
import { Headers } from '../packages/nitro-networking/src/Headers'

function trace(fn: () => unknown): string {
  try { return JSON.stringify(fn()) } catch (e) { return 'THROW ' + (e instanceof Error ? e.constructor.name + ':' + e.message : String(e)) }
}

function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

test('report', () => {
  const out: string[] = []
  // randomized mutation
  const names = ['a', 'b', 'c', 'd', 'set-cookie', 'e']
  const results: string[] = []
  for (let seed = 1; seed <= 3000; seed++) {
    const r = seeded(seed)
    const h = new Headers()
    for (let i = 0; i < 4; i++) h.append(names[Math.floor(r() * names.length)] ?? 'a', 'v' + i)
    results.push(trace(() => {
      const seen: string[] = []
      let steps = 0
      h.forEach((v, k, self) => {
        seen.push(k + '=' + v)
        if (++steps > 20) throw new Error('loop')
        const op = r()
        const n = names[Math.floor(r() * names.length)] ?? 'a'
        if (op < 0.3) self.set(n, 'x' + steps)
        else if (op < 0.5) self.delete(n)
        else if (op < 0.7) self.append(n, 'y' + steps)
      })
      return seen
    }))
  }
  let hash = 0
  for (const s of results.join('|')) hash = (hash * 31 + s.charCodeAt(0)) | 0
  out.push('RANDOM_HASH=' + hash + ' n=' + results.length + ' sample=' + results[7])
  // subclass override
  class Sub extends Headers { *entries(): IterableIterator<[string, string]> { yield ['sub', 'class'] } }
  out.push('SUB=' + trace(() => { const s: string[] = []; new Sub({ a: '1' }).forEach((v, k) => s.push(k + v)); return s }))
  // instance iterator override
  const h2 = new Headers({ a: '1' })
  Object.defineProperty(h2, Symbol.iterator, { value: function* () { yield ['i', 'inst'] } })
  out.push('INST=' + trace(() => { const s: string[] = []; h2.forEach((v, k) => s.push(k + v)); return s }))
  // entries getter count
  const h3 = new Headers({ a: '1', b: '2' })
  let reads = 0
  const orig = Headers.prototype.entries
  Object.defineProperty(h3, 'entries', { get() { reads++; return orig } })
  out.push('GETTER=' + trace(() => { const s: string[] = []; h3.forEach((v, k) => s.push(k + v)); return [s, reads] }))
  // non-callable iterator
  const h4 = new Headers({ a: '1' })
  Object.defineProperty(h4, Symbol.iterator, { value: 5 })
  out.push('NONCALL=' + trace(() => h4.forEach(() => {})))
  const h5 = new Headers({ a: '1' })
  Object.defineProperty(h5, Symbol.iterator, { value: () => 3 })
  out.push('NONOBJ=' + trace(() => h5.forEach(() => {})))
  // thisArg and third arg
  const h6 = new Headers({ a: '1' })
  out.push('THIS=' + trace(() => { let ok = false; const ctx = {}; h6.forEach(function (this: unknown, _v, _k, self) { ok = this === ctx && self === h6 }, ctx); return ok }))
  // throw in default path then reuse
  const h7 = new Headers({ a: '1', b: '2' })
  out.push('THROWREUSE=' + trace(() => { try { h7.forEach(() => { throw new Error('x') }) } catch {} const s: string[] = []; h7.forEach((v, k) => s.push(k + v)); return s }))
  // response immutable
  const r = Headers.fromResponse([{ name: 'Set-Cookie', value: 'a' }, { name: 'Set-Cookie', value: 'b' }, { name: 'X', value: '1' }])
  out.push('RESP=' + trace(() => { const s: string[] = []; r.forEach((v, k) => s.push(k + v)); return s }))
  console.log('OBS ' + out.join('\nOBS '))
  expect(out.length).toBeGreaterThan(0)
})
