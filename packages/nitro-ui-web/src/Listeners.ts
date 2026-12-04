import { reportUIError } from './errors'

/** The subscription shape shared by every spec's `add...Listener` method. */
export interface ListenerSubscription {
  remove: () => void
}

/** A set of spec listeners that each receive an event even when an earlier one throws. */
export class Listeners<Args extends unknown[]> {
  readonly #listeners = new Set<(...args: Args) => void>()

  get size(): number {
    return this.#listeners.size
  }

  add(listener: (...args: Args) => void): ListenerSubscription {
    // A listener added twice gets its own subscription, as on native.
    const wrapper = (...args: Args) => listener(...args)
    this.#listeners.add(wrapper)
    return {
      remove: () => {
        this.#listeners.delete(wrapper)
      },
    }
  }

  emit(...args: Args): void {
    for (const listener of [...this.#listeners]) {
      try {
        listener(...args)
      } catch (error) {
        reportUIError(error)
      }
    }
  }

  clear(): void {
    this.#listeners.clear()
  }
}
