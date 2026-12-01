import type { AnimationFrameScheduler as AnimationFrameSchedulerSpec } from '../specs/AnimationFrameScheduler.nitro'
import { WebHybridObject } from './HybridObject'

/** Browser animation frames. Disposing cancels the frames this object requested. */
export class AnimationFrameScheduler extends WebHybridObject implements AnimationFrameSchedulerSpec {
  readonly #pending = new Set<number>()

  requestAnimationFrame(callback: (timestamp: number) => void): number {
    const id = window.requestAnimationFrame((timestamp) => {
      this.#pending.delete(id)
      callback(timestamp)
    })
    this.#pending.add(id)
    return id
  }

  cancelAnimationFrame(id: number): void {
    this.#pending.delete(id)
    window.cancelAnimationFrame(id)
  }

  override dispose(): void {
    for (const id of this.#pending) window.cancelAnimationFrame(id)
    this.#pending.clear()
  }
}
