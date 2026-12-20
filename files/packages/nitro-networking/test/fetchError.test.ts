import {describe, expect, it, mock, beforeEach} from 'bun:test'

type Impl = (url: string, options: unknown, cancellation: any) => Promise<any>
let impl: Impl = () => Promise.reject(new Error('unset'))

class FakeCancellation {
  cancelled = false
  hooks: Array<() => void> = []
  cancel() { this.cancelled = true; for (const h of this.hooks) h() }
}

mock.module('../src/specs/FetchCancellation.nitro', () => ({FetchCancellation: FakeCancellation}))
mock.module('../src/index', () => ({
  FetchCancellation: FakeCancellation,
  RequestMethod: {GET: 0, HEAD: 1, POST: 2, PUT: 3, PATCH: 4, DELETE: 5, OPTIONS: 6, 0: 'GET', 1: 'HEAD', 2: 'POST', 3: 'PUT', 4: 'PATCH', 5: 'DELETE', 6: 'OPTIONS'},
  Networking: {fetch: (url: string, options: unknown, c: unknown) => impl(url, options, c)},
}))

const {fetch} = await import('../src/fetch')
const {AbortController, AbortSignal} = await import('../src/AbortController')

async function rejectionOf(p: Promise<unknown>): Promise<any> {
  try { await p } catch (e) { return e }
  throw new Error('expected rejection')
}

function hangUntilCancelled(): Impl {
  return (_u, _o, c) => new Promise((_res, rej) => {
    if (c) c.hooks.push(() => rej(new Error('native cancelled')))
  })
}

describe('fetch network failure', () => {
  it('wraps a plain native Error in a TypeError with message and cause', async () => {
    const native = new Error('Could not connect to the server.')
    impl = () => Promise.reject(native)
    const e = await rejectionOf(fetch('http://127.0.0.1:1/'))
    expect(e).toBeInstanceOf(TypeError)
    expect(e.name).toBe('TypeError')
    expect(e.message).toBe('Could not connect to the server.')
    expect(e.cause).toBe(native)
  })
  it('wraps a non-Error rejection', async () => {
    impl = () => Promise.reject('boom')
    const e = await rejectionOf(fetch('not a url'))
    expect(e).toBeInstanceOf(TypeError)
    expect(e.message).toBe('boom')
    expect(e.cause).toBe('boom')
  })
  it('passes a native TypeError through as the same object', async () => {
    const native = new TypeError('GET and HEAD requests cannot have a body.')
    impl = () => Promise.reject(native)
    const e = await rejectionOf(fetch('http://x/'))
    expect(e).toBe(native)
  })
  it('wraps a failure on a signal that was never aborted', async () => {
    const native = new Error('dns fail')
    impl = () => Promise.reject(native)
    const ac = new AbortController()
    const e = await rejectionOf(fetch('http://nitro.invalid/', {signal: ac.signal}))
    expect(e).toBeInstanceOf(TypeError)
    expect(e.cause).toBe(native)
  })
})

describe('fetch abort keeps reason', () => {
  it('abort mid-flight rejects with AbortError', async () => {
    impl = hangUntilCancelled()
    const ac = new AbortController()
    const p = fetch('http://x/', {signal: ac.signal})
    await new Promise(r => setTimeout(r, 5))
    ac.abort()
    const e = await rejectionOf(p)
    expect(e).not.toBeInstanceOf(TypeError)
    expect(e.name).toBe('AbortError')
  })
  it('custom string reason is kept as-is', async () => {
    impl = hangUntilCancelled()
    const ac = new AbortController()
    const p = fetch('http://x/', {signal: ac.signal})
    await new Promise(r => setTimeout(r, 5))
    ac.abort('stop')
    expect(await rejectionOf(p)).toBe('stop')
  })
  it('custom TypeError-free object reason kept identical', async () => {
    impl = hangUntilCancelled()
    const ac = new AbortController()
    const reason = {why: 'custom'}
    const p = fetch('http://x/', {signal: ac.signal})
    await new Promise(r => setTimeout(r, 5))
    ac.abort(reason)
    expect(await rejectionOf(p)).toBe(reason)
  })
  it('pre-aborted signal rejects with reason', async () => {
    impl = () => { throw new Error('should not be called') }
    const e = await rejectionOf(fetch('http://x/', {signal: AbortSignal.abort()}))
    expect(e.name).toBe('AbortError')
  })
  it('AbortSignal.timeout rejects with TimeoutError', async () => {
    impl = hangUntilCancelled()
    const e = await rejectionOf(fetch('http://x/', {signal: AbortSignal.timeout(20)}))
    expect(e).not.toBeInstanceOf(TypeError)
    expect(e.name).toBe('TimeoutError')
  })
  it('native rejects with its own error after abort: reason wins', async () => {
    const ac = new AbortController()
    impl = () => new Promise((_r, rej) => setTimeout(() => rej(new Error('late native')), 10))
    const p = fetch('http://x/', {signal: ac.signal})
    ac.abort('first')
    expect(await rejectionOf(p)).toBe('first')
  })
})

describe('unchanged paths', () => {
  it('body method rejection is not wrapped', async () => {
    const bodyErr = new Error('body fail')
    impl = () => Promise.resolve({status: 200, ok: true, headerEntries: [], text: () => Promise.reject(bodyErr)})
    const res = await fetch('http://x/')
    expect(await rejectionOf(res.text())).toBe(bodyErr)
  })
  it('unsupported method still rejects with its own TypeError', async () => {
    impl = () => Promise.reject(new Error('should not reach'))
    const e = await rejectionOf(fetch('http://x/', {method: 'BOGUS' as any}))
    expect(e).toBeInstanceOf(TypeError)
    expect(e.message).toBe('Unsupported HTTP method: BOGUS')
  })
})
