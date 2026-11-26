import { Android, iOS, type HybridObject } from 'nitro-core'
import type { CameraOrientation } from '../common-types/CameraOrientation'
import type { OrientationSource } from '../common-types/OrientationSource'

export * from '#nitro/OrientationManager'

/**
 * The {@linkcode OrientationManager} allows listening to
 * {@linkcode CameraOrientation} changes, like device- or interface-
 * orientation.
 */
@iOS({ language: 'swift', allowMultipleImplementations: true })
@Android({ language: 'kotlin', allowMultipleImplementations: true })
export declare class OrientationManager extends HybridObject {
  /**
   * Represents the {@linkcode OrientationSource} this {@linkcode OrientationManager}
   * is tracking.
   */
  readonly source: OrientationSource
  /**
   * Get the current {@linkcode CameraOrientation}, or `undefined` if no
   * orientation is known.
   */
  readonly currentOrientation: CameraOrientation | undefined
  /**
   * Starts listening to orientation changes.
   */
  startOrientationUpdates(
    onChanged: (orientation: CameraOrientation) => void,
  ): void
  /**
   * Stops listening to orientation changes.
   */
  stopOrientationUpdates(): void
}
