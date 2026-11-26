import EventTarget, {type Event} from 'event-target-shim'
import {FetchCancellation} from 'react-nitro-networking'

interface SignalState {
  aborted: boolean
  reason: unknown
  cancellation?: FetchCancellation
}

const states = new WeakMap<AbortSignal, SignalState>()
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

function abort(signal: AbortSignal, reason?: unknown) {
  const state = stateOf(signal)
  if (state.aborted) return
  state.aborted = true
  state.reason = reason === undefined ? namedError('AbortError', 'The operation was aborted.') : reason
  state.cancellation?.cancel()
  signal.dispatchEvent({type: 'abort'})
}

/** A native request group is allocated only when a fetch uses this signal. */
export function fetchCancellation(signal: AbortSignal): FetchCancellation {
  signal.throwIfAborted()
  const state = stateOf(signal)
  return state.cancellation ??= new FetchCancellation()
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
    setTimeout(() => {
      const error = namedError('TimeoutError', 'The operation timed out.')
      abort(signal, error)
    }, milliseconds)
    return signal
  }
}

export class AbortController {
  readonly signal = new AbortSignal(constructionKey)
  abort(reason?: unknown): void { abort(this.signal, reason) }
}
