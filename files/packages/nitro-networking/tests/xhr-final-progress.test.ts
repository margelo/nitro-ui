import { expect, mock, test } from 'bun:test'

// Test doubles for the native Nitro modules only. XMLHttpRequest.ts, Networking.ts, AbortController.ts, Body.ts and Headers.ts are the real sources.
const RequestMethod: Record<string | number, string | number> = {}
;['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].forEach((name, index) => {
  RequestMethod[name] = index
  RequestMethod[index] = name
})

let nextResponse: (url: string) => unknown = () => { throw new Error('no response configured') }
let nativeCalls = 0

mock.module('../src/specs/Networking.nitro', () => ({
  RequestMethod,
  Networking: {
    fetch: async (url: string) => {
      nativeCalls++
      return nextResponse(url)
    },
  },
}))
mock.module('../src/specs/FetchCancellation.nitro', () => ({
  FetchCancellation: class {
    cancelled = false
    cancel() { this.cancelled = true }
  },
}))

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function fakeResponse(url: string, chunks: string[], delay: number) {
  const encoder = new TextEncoder()
  const total = chunks.reduce((sum, chunk) => sum + encoder.encode(chunk).byteLength, 0)
  let index = 0
  return {
    status: 200,
    statusText: 'OK',
    url,
    headerEntries: [
      { name: 'Content-Type', value: 'text/plain' },
      { name: 'Content-Length', value: String(total) },
    ],
    readBodyChunk: async () => {
      if (delay > 0) await sleep(delay)
      if (index >= chunks.length) return undefined
      return encoder.encode(chunks[index++]).slice().buffer
    },
  }
}

const { XMLHttpRequest } = await import('../src/XMLHttpRequest')

function record(xhr: any): string[] {
  const events: string[] = []
  xhr.addEventListener('readystatechange', () => events.push(`rs${xhr.readyState}`))
  for (const type of ['loadstart', 'progress', 'load', 'loadend', 'abort', 'error', 'timeout']) {
    xhr.addEventListener(type, () => events.push(type))
  }
  return events
}

const count = (events: string[], name: string) => events.filter((event) => event === name).length

test('control: a normal single-chunk GET ends with one load and one loadend', async () => {
  nextResponse = (url) => fakeResponse(url, ['hello'], 0)
  const xhr: any = new XMLHttpRequest()
  const events = record(xhr)
  xhr.open('GET', 'https://example.test/normal')
  xhr.send()
  await sleep(300)
  console.log('normal events:', JSON.stringify(events), 'readyState:', xhr.readyState, 'text:', JSON.stringify(xhr.responseText))
  expect(events.slice(-4)).toEqual(['progress', 'rs4', 'load', 'loadend'])
  expect(count(events, 'loadend')).toBe(1)
  expect(xhr.responseText).toBe('hello')
})

test('control: abort() from a mid-stream progress event ends the request once', async () => {
  nextResponse = (url) => fakeResponse(url, ['a', 'b', 'c', 'd', 'e'], 70)
  const xhr: any = new XMLHttpRequest()
  const events = record(xhr)
  xhr.onprogress = () => xhr.abort()
  xhr.open('GET', 'https://example.test/stream')
  xhr.send()
  await sleep(800)
  console.log('mid-stream abort events:', JSON.stringify(events), 'readyState:', xhr.readyState)
  expect(count(events, 'loadend')).toBe(1)
  expect(events).not.toContain('load')
  expect(xhr.readyState).toBe(0)
})

test('abort() from the final progress event ends the request once', async () => {
  nextResponse = (url) => fakeResponse(url, ['hello'], 0)
  const xhr: any = new XMLHttpRequest()
  const events = record(xhr)
  xhr.onprogress = () => xhr.abort()
  xhr.open('GET', 'https://example.test/final')
  xhr.send()
  await sleep(300)
  console.log('final-progress abort events:', JSON.stringify(events), 'readyState:', xhr.readyState, 'status:', xhr.status)
  expect(nativeCalls).toBeGreaterThan(0)
  expect(count(events, 'loadend')).toBe(1)
  expect(events).not.toContain('load')
  expect(xhr.readyState).toBe(0)
})
