import type { SerializedError } from './protocol'

const pending: unknown[] = []

function isCallable(value: unknown): value is (...args: unknown[]) => unknown {
  return typeof value === 'function'
}

function guard<Args extends unknown[]>(callback: (...args: Args) => void) {
  return (...args: Args) => {
    try {
      callback(...args)
    } catch (error) {
      pending.push(error)
    }
  }
}

/**
 * Records errors thrown by timer, animation frame, and microtask callbacks, and unhandled promise rejections,
 * so the test that caused them fails instead of passing while the error only reaches the device log.
 */
export function captureUncaughtErrors(): void {
  const { setTimeout, setInterval, requestAnimationFrame, queueMicrotask } = globalThis
  globalThis.setTimeout = (callback, ms, ...args) => setTimeout(guard(callback), ms, ...args)
  globalThis.setInterval = (callback, ms, ...args) => setInterval(guard(callback), ms, ...args)
  globalThis.requestAnimationFrame = (callback) => requestAnimationFrame(guard(callback))
  globalThis.queueMicrotask = (callback) => queueMicrotask(guard(callback))
  // Hermes reports rejections that stay unhandled when its own Promise implementation is in use.
  const enableTracker: unknown = Reflect.get(HermesInternal, 'enablePromiseRejectionTracker')
  if (isCallable(enableTracker)) {
    enableTracker.call(HermesInternal, {
      allRejections: true,
      onUnhandled: (_id: number, rejection: unknown) => {
        pending.push(rejection)
      },
    })
  }
}

/** Returns and clears the errors recorded since the last call, labeled as uncaught. */
export function takeUncaughtErrors(serialize: (error: unknown) => SerializedError): SerializedError[] {
  return pending.splice(0).map((error) => {
    const serialized = serialize(error)
    return { message: `Uncaught ${serialized.message}`, stack: `Uncaught ${serialized.stack}` }
  })
}
