import { test, expect, mock } from 'bun:test'

const calls: Array<[string, unknown]> = []
function nativeNumber(name: string, id: unknown) {
  if (typeof id !== 'number') throw new Error(`${name}(...): Value is ${id}, expected a number`)
  calls.push([name, id])
}
class Timers {
  setTimeout(_cb: () => void, _ms: number) { return 5 }
  setInterval(_cb: () => void, _ms: number) { return 6 }
  clearTimeout(id: unknown) { nativeNumber('Timers.clearTimeout', id) }
  clearInterval(id: unknown) { nativeNumber('Timers.clearInterval', id) }
}
class AnimationFrameScheduler {
  requestAnimationFrame(_cb: unknown) { return 9 }
  cancelAnimationFrame(id: unknown) { nativeNumber('AnimationFrameScheduler.cancelAnimationFrame', id) }
}
const noop = () => {}
mock.module('nitro-ui-core', () => ({
  Timers,
  AnimationFrameScheduler,
  Performance: class {},
  Logger: { info: noop, debug: noop, warn: noop, error: noop },
}))
mock.module('nitro-networking/globals', () => ({}))
mock.module('../src/webURL', () => ({ URL: globalThis.URL, URLSearchParams: globalThis.URLSearchParams }))

const g = globalThis as any
const saved = {
  process: g.process, console: g.console, setTimeout: g.setTimeout, clearTimeout: g.clearTimeout,
  setInterval: g.setInterval, clearInterval: g.clearInterval, performance: g.performance,
  queueMicrotask: g.queueMicrotask, URL: g.URL, URLSearchParams: g.URLSearchParams,
  requestAnimationFrame: g.requestAnimationFrame, cancelAnimationFrame: g.cancelAnimationFrame,
}
g.__DEV__ = true
g.HermesInternal = { enqueueJob: (f: () => void) => saved.queueMicrotask(f) }
await import('../src/installGlobals')
const installed = {
  clearTimeout: g.clearTimeout, clearInterval: g.clearInterval, cancelAnimationFrame: g.cancelAnimationFrame,
}
Object.assign(g, saved)

const fns = ['clearTimeout', 'clearInterval', 'cancelAnimationFrame'] as const

for (const name of fns) {
  test(`${name}(null) does not throw or reach native`, () => {
    calls.length = 0
    expect(() => installed[name](null)).not.toThrow()
    expect(calls).toEqual([])
  })
  test(`${name}(undefined) does not throw or reach native`, () => {
    calls.length = 0
    expect(() => installed[name](undefined)).not.toThrow()
    expect(calls).toEqual([])
  })
  test(`${name}(0) and ${name}(42) still reach native`, () => {
    calls.length = 0
    installed[name](0)
    installed[name](42)
    expect(calls.map((c) => c[1])).toEqual([0, 42])
  })
}
