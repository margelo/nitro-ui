import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Haptics'

export type HapticImpactStyle = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid'
export type HapticNotificationType = 'success' | 'warning' | 'error'

/**
 * Plays the system's haptic feedback. Calls return immediately and do nothing on devices without haptics.
 * Android follows the system touch feedback setting and needs no `VIBRATE` permission.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridHaptics' } })
@iOS({ language: 'swift', implementation: { className: 'HybridHaptics' } })
export declare class Haptics extends HybridObject {
  /** Signals that something hit or snapped into place, such as a drag ending on a target. */
  static impact(style: HapticImpactStyle): void
  /** Signals that a task succeeded, failed, or produced a warning. */
  static notification(type: HapticNotificationType): void
  /** Signals that the selection changed, such as a picker moving to the next value. */
  static selection(): void
}
