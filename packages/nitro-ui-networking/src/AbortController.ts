import EventTarget, {type Event} from 'event-target-shim'
import {FetchCancellation} from './specs/FetchCancellation.nitro'

declare function setTimeout(callback: () => void, delay: number): number

export interface FetchAbortSignal {
  readonly aborted: boolean
  readonly reason?: unknown
  addEventListener(type: 'abort', listener: () => void): void
  removeEventListener(type: 'abort', listener: () => void): void
}

interface SignalState {
  aborted: boolean
  reason: unknown
}

const states = new WeakMap<FetchAbortSignal, SignalState>()
const cancellations = new WeakMap<FetchAbortSignal, FetchCancellationGroup>()
const constructionKey = Symbol('AbortSignal')

function stateOf(signal: AbortSignal): SignalState {
  const state = states.get(signal)
  if (state === undefined) throw new TypeError('Invalid AbortSignal')
  return state
}

function namedError(name: string, message: string): Error {
  const error = new Error(message)
  error.name = name
  return error
}

function reasonOrAbortError(reason: unknown): unknown {
  return reason === undefined ? namedError('AbortError', 'The operation was aborted.') : reason
}

export function abortReason(signal: FetchAbortSignal): unknown {
  return reasonOrAbortError(signal.reason)
}

function abort(signal: AbortSignal, reason?: unknown) {
  const state = stateOf(signal)
  if (state.aborted) return
  state.aborted = true
  state.reason = reasonOrAbortError(reason)
  const cancellation = cancellations.get(signal)
  cancellation?.cancel()
  signal.dispatchEvent({type: 'abort'})
}

export class FetchCancellationGroup {
  readonly native = new FetchCancellation()
  private readonly pending = new Set<(reason: unknown) => void>()

  constructor(private readonly signal: FetchAbortSignal) {}

  throwIfAborted(): void {
    if (this.signal.aborted) throw abortReason(this.signal)
  }

  cancel(): void {
    this.native.cancel()
    const reason = abortReason(this.signal)
    for (const reject of this.pending) reject(reason)
    this.pending.clear()
  }

  /** Calls `listener` with the abort reason once, unless removed first. */
  onAbort(listener: (reason: unknown) => void): () => void {
    this.pending.add(listener)
    return () => this.pending.delete(listener)
  }

  // This also settles fetches that are still waiting for a user-provided Blob.
  observe<T>(operation: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (this.signal.aborted) {
        const reason = abortReason(this.signal)
        reject(reason)
      } else {
        this.pending.add(reject)
      }

      operation.then(value => {
        this.pending.delete(reject)
        if (this.signal.aborted) {
          const reason = abortReason(this.signal)
          reject(reason)
        } else {
          resolve(value)
        }
      }, error => {
        this.pending.delete(reject)
        const reason = this.signal.aborted ? abortReason(this.signal) : error
        reject(reason)
      })
    })
  }
}

/** A native request group is allocated only when a fetch uses this signal. */
export function fetchCancellation(signal: FetchAbortSignal): FetchCancellationGroup {
  if (signal.aborted) throw abortReason(signal)
  const existing = cancellations.get(signal)
  if (existing !== undefined) return existing

  const group = new FetchCancellationGroup(signal)
  if (!states.has(signal)) {
    const onAbort = () => {
      if (!signal.aborted) return
      signal.removeEventListener('abort', onAbort)
      group.cancel()
    }
    signal.addEventListener('abort', onAbort)
  }
  cancellations.set(signal, group)
  return group
}

// The native timers accept a signed 32-bit millisecond delay.
const maxTimerDelay = 2 ** 31 - 1

function scheduleTimeout(signal: AbortSignal, remaining: number): void {
  const delay = Math.min(remaining, maxTimerDelay)
  setTimeout(() => {
    if (remaining > delay) {
      scheduleTimeout(signal, remaining - delay)
      return
    }
    const error = namedError('TimeoutError', 'The operation timed out.')
    abort(signal, error)
  }, delay)
}

const AbortEventTarget = EventTarget<{abort: Event}, {onabort: Event}>('abort')

export class AbortSignal extends AbortEventTarget {
  constructor(key: typeof constructionKey) {
    super()
    if (key !== constructionKey) throw new TypeError('Illegal AbortSignal constructor')
    states.set(this, {aborted: false, reason: undefined})
  }
  get aborted() { return stateOf(this).aborted }
  get reason() { return stateOf(this).reason }
  throwIfAborted(): void {
    const state = stateOf(this)
    if (state.aborted) throw state.reason
  }
  static abort(reason?: unknown): AbortSignal {
    const signal = new AbortSignal(constructionKey)
    abort(signal, reason)
    return signal
  }
  static timeout(milliseconds: number): AbortSignal {
    if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) throw new RangeError('Timeout must be a nonnegative integer.')
    const signal = new AbortSignal(constructionKey)
    scheduleTimeout(signal, milliseconds)
    return signal
  }
}

export class AbortController {
  readonly signal = new AbortSignal(constructionKey)
  abort(reason?: unknown): void { abort(this.signal, reason) }
}
