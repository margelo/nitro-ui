import { Android, iOS } from 'nitro-core'
import type { ListenerSubscription } from './ListenerSubscription'
import type { View } from './View.nitro'

export * from '#nitro/Switch'

/**
 * A platform on/off switch: `UISwitch` on iOS and a Material switch on Android.
 * The switch keeps its natural size, at the leading edge of a larger frame and vertically centered.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridSwitch' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridSwitch',
  },
})
export declare class Switch extends View {
  public constructor()

  /** Whether the switch is on. Setting it animates while visible and does not notify listeners. Defaults to false. */
  value: boolean

  /** Whether the switch responds to touches. A disabled switch is dimmed. Defaults to true. */
  isEnabled: boolean

  /**
   * Colors the track while the switch is on.
   * Pass `undefined` to restore the platform color.
   * @param color A packed 0xRRGGBBAA color.
   */
  setOnTintColor(color?: number): void

  /**
   * Colors the thumb in both states.
   * Pass `undefined` to restore the platform color.
   * @param color A packed 0xRRGGBBAA color.
   */
  setThumbColor(color?: number): void

  /** Observes value changes made by the user. Remove the subscription when observation ends. */
  addOnValueChangeListener(listener: (value: boolean) => void): ListenerSubscription
}
