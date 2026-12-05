/**
 * Browser APIs captured when the host loads, before app code can replace or polyfill the globals.
 * Web implementations of Nitro objects use these so they always reach the browser's own versions.
 */
export const browser = {
  setTimeout: globalThis.setTimeout.bind(globalThis),
  clearTimeout: globalThis.clearTimeout.bind(globalThis),
  setInterval: globalThis.setInterval.bind(globalThis),
  clearInterval: globalThis.clearInterval.bind(globalThis),
  requestAnimationFrame: globalThis.requestAnimationFrame.bind(globalThis),
  cancelAnimationFrame: globalThis.cancelAnimationFrame.bind(globalThis),
  queueMicrotask: globalThis.queueMicrotask.bind(globalThis),
  performance: globalThis.performance,
  crypto: globalThis.crypto,
  fetch: globalThis.fetch.bind(globalThis),
  Headers: globalThis.Headers,
  AbortController: globalThis.AbortController,
  URL: globalThis.URL,
  URLSearchParams: globalThis.URLSearchParams,
  ReadableStream: globalThis.ReadableStream,
  WebSocket: globalThis.WebSocket,
  console: {
    debug: console.debug.bind(console),
    info: console.info.bind(console),
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
  },
}
