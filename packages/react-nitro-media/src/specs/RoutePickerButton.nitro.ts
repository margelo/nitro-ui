import { Android, iOS } from 'nitro-core'
import type { View } from 'react-nitro-renderer/hybrids'

export * from '#nitro/RoutePickerButton'

/**
 * A button that opens the system picker for audio and video outputs, such as
 * AirPlay devices, Bluetooth headphones and speakers.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridRoutePickerButton' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridRoutePickerButton' } })
export declare class RoutePickerButton extends View {
  public constructor()

  /** The icon color as `0xRRGGBBAA`. Defaults to the system tint. */
  tintColor: number | undefined
  /** iOS only. The icon color while playing to an external device. */
  activeTintColor: number | undefined
}
