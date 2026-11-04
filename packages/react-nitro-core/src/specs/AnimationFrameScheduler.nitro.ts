import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/AnimationFrameScheduler'

/**
 * Schedules callbacks synchronized with display refreshes.
 * Pending requests are cancelled when this object is disposed.
 * @see {@link AnimationFrameScheduler.requestAnimationFrame}
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridAnimationFrameScheduler' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridAnimationFrameScheduler',
  },
})
export declare class AnimationFrameScheduler extends HybridObject {
  public constructor()

  /**
   * Schedules a callback once on an upcoming display refresh.
   * The timestamp is monotonic milliseconds since this scheduler was created.
   * Callbacks for the same frame receive the same timestamp.
   * @returns An ID for {@link AnimationFrameScheduler.cancelAnimationFrame}.
   */
  requestAnimationFrame(callback: (timestamp: number) => void): number

  /** Cancels a pending animation frame callback. Unknown IDs are ignored. */
  cancelAnimationFrame(id: number): void
}
