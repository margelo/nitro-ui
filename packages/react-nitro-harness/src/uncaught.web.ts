import type { SerializedError } from './protocol'

const pending: unknown[] = []
// Browsers report this when resize observers change layout again within a frame; it is benign and they retry.
const resizeObserverLoop = /^ResizeObserver loop (completed with undelivered notifications|limit exceeded)/

/**
 * Records errors thrown by callbacks and unhandled promise rejections, so the test that caused them fails
 * instead of passing while the error only reaches the browser console.
 */
export function captureUncaughtErrors(): void {
  window.addEventListener('error', (event) => {
    if (resizeObserverLoop.test(event.message)) return
    const error: unknown = event.error
    pending.push(error ?? new Error(event.message))
  })
  window.addEventListener('unhandledrejection', (event) => {
    const reason: unknown = event.reason
    pending.push(reason)
  })
}

/** Returns and clears the errors recorded since the last call, labeled as uncaught. */
export function takeUncaughtErrors(serialize: (error: unknown) => SerializedError): SerializedError[] {
  return pending.splice(0).map((error) => {
    const serialized = serialize(error)
    return { message: `Uncaught ${serialized.message}`, stack: `Uncaught ${serialized.stack}` }
  })
}
