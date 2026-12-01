import type { Timers as TimersSpec } from '../specs/Timers.nitro'
import { WebHybridObject } from './HybridObject'

/** Browser timers. Disposing cancels the timers this object scheduled. */
export class Timers extends WebHybridObject implements TimersSpec {
  readonly #timeouts = new Set<number>()
  readonly #intervals = new Set<number>()

  setTimeout(callback: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      this.#timeouts.delete(id)
      callback()
    }, ms)
    this.#timeouts.add(id)
    return id
  }

  clearTimeout(id: number): void {
    this.#timeouts.delete(id)
    window.clearTimeout(id)
  }

  setInterval(callback: () => void, ms: number): number {
    const id = window.setInterval(callback, ms)
    this.#intervals.add(id)
    return id
  }

  clearInterval(id: number): void {
    this.#intervals.delete(id)
    window.clearInterval(id)
  }

  override dispose(): void {
    for (const id of this.#timeouts) window.clearTimeout(id)
    for (const id of this.#intervals) window.clearInterval(id)
    this.#timeouts.clear()
    this.#intervals.clear()
  }
}
