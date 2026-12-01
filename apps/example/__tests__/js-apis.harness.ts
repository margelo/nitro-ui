// Runtime APIs that apps and libraries rely on, checked on every platform so they behave the same.
import axios, { AxiosError } from 'axios'
import { Platform } from 'react-nitro-core'
import { describe, expect, it } from 'react-nitro-harness'
import { BASE } from './testServer'

const client = axios.create({ adapter: 'fetch', baseURL: BASE })

describe('timers and scheduling', () => {
  it('runs microtasks before timeouts, and timeouts in delay order', async () => {
    const order: string[] = []
    await new Promise<void>((resolve) => {
      setTimeout(() => order.push('timeout 20'), 20)
      setTimeout(() => {
        order.push('timeout 0')
      }, 0)
      queueMicrotask(() => order.push('microtask'))
      Promise.resolve().then(() => order.push('promise'))
      setTimeout(resolve, 40)
    })
    expect(order).toEqual(['microtask', 'promise', 'timeout 0', 'timeout 20'])
  })

  it('repeats intervals until cleared', async () => {
    let ticks = 0
    await new Promise<void>((resolve) => {
      const id = setInterval(() => {
        ticks++
        if (ticks === 3) {
          clearInterval(id)
          setTimeout(resolve, 30)
        }
      }, 5)
    })
    expect(ticks).toBe(3)
  })

  it('does not run a cleared timeout', async () => {
    let ran = false
    const id = setTimeout(() => { ran = true }, 5)
    clearTimeout(id)
    await new Promise<void>((resolve) => setTimeout(resolve, 20))
    expect(ran).toBe(false)
  })

  it('passes a timestamp to animation frame callbacks and cancels them', async () => {
    let cancelledRan = false
    const cancelled = requestAnimationFrame(() => { cancelledRan = true })
    cancelAnimationFrame(cancelled)
    const timestamp = await new Promise<number>((resolve) => requestAnimationFrame(resolve))
    expect(typeof timestamp).toBe('number')
    expect(timestamp).toBeGreaterThan(0)
    expect(cancelledRan).toBe(false)
  })

  it('has a monotonic performance clock', async () => {
    const start = performance.now()
    await new Promise<void>((resolve) => setTimeout(resolve, 10))
    expect(performance.now() - start).toBeGreaterThanOrEqual(8)
    expect(performance.timeOrigin).toBeGreaterThan(0)
  })
})

describe('URL', () => {
  it('parses and edits URLs', () => {
    const url = new URL('https://example.com:8080/a/b?x=1&y=two#frag')
    expect(url.hostname).toBe('example.com')
    expect(url.port).toBe('8080')
    expect(url.pathname).toBe('/a/b')
    expect(url.searchParams.get('y')).toBe('two')
    expect(url.hash).toBe('#frag')
    url.searchParams.append('z', 'a b')
    expect(url.search).toBe('?x=1&y=two&z=a+b')
  })

  it('resolves relative URLs against a base', () => {
    expect(new URL('../c?d=1', 'https://example.com/a/b/').href).toBe('https://example.com/a/c?d=1')
  })

  it('serializes URLSearchParams', () => {
    const params = new URLSearchParams({ a: '1', b: 'x y' })
    params.append('a', '2')
    expect(params.getAll('a')).toEqual(['1', '2'])
    expect(params.toString()).toBe('a=1&b=x+y&a=2')
  })
})

describe('AbortController', () => {
  it('aborts with a reason and notifies listeners', () => {
    const controller = new AbortController()
    let notified = false
    controller.signal.addEventListener('abort', () => { notified = true })
    controller.abort('stop')
    expect(controller.signal.aborted).toBe(true)
    expect(controller.signal.reason).toBe('stop')
    expect(notified).toBe(true)
  })
})

describe('console', () => {
  it('accepts every level without throwing', () => {
    console.log('log', { a: 1 })
    console.info('info')
    console.debug('debug')
    console.warn('warn from js-apis test')
    console.assert(true, 'never printed')
  })
})

describe('axios (fetch adapter)', () => {
  it('GETs JSON with query params and headers', async () => {
    const response = await client.get('/get', { params: { q: 'nitro' }, headers: { 'X-Test': 'yes' } })
    expect(response.status).toBe(200)
    expect(response.data.args).toEqual({ q: 'nitro' })
    expect(response.data.headers['X-Test']).toBe('yes')
  })

  it('POSTs a JSON body', async () => {
    const response = await client.post('/post', { hello: 'world', n: 1 })
    expect(response.data.json).toEqual({ hello: 'world', n: 1 })
    expect(String(response.data.headers['Content-Type'])).toContain('application/json')
  })

  it('rejects with the status for HTTP errors', async () => {
    let error: unknown
    try {
      await client.get('/status/404')
    } catch (caught) {
      error = caught
    }
    expect(error instanceof AxiosError).toBe(true)
    expect(error instanceof AxiosError ? error.response?.status : undefined).toBe(404)
  })

  it('cancels a request with an AbortSignal', async () => {
    const controller = new AbortController()
    const request = client.get('/delay/2', { signal: controller.signal })
    setTimeout(() => controller.abort(), 50)
    let error: unknown
    try {
      await request
    } catch (caught) {
      error = caught
    }
    expect({ cancel: axios.isCancel(error), name: error instanceof Error ? error.name : typeof error, code: error instanceof AxiosError ? error.code : undefined }).toEqual({ cancel: true, name: 'CanceledError', code: 'ERR_CANCELED' })
  })

  it('downloads binary data as an ArrayBuffer', async () => {
    const response = await client.get('/bytes/16', { responseType: 'arraybuffer' })
    const bytes = new Uint8Array(response.data)
    expect(bytes.length).toBe(16)
    expect(bytes[15]).toBe(15)
  })
})

describe('browser dialogs', () => {
  it('provides alert only on the web, where it is a browser dialog', () => {
    const alert: unknown = Reflect.get(globalThis, 'alert')
    expect(typeof alert).toBe(Platform.select({ ios: 'undefined', android: 'undefined', web: 'function' }))
  })
})
