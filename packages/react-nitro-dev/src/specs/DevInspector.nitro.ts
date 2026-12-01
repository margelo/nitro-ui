import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DevInspector'

/** Identifies a device in Nitro DevTools. */
export interface DevDevice {
  /** Stays the same for this app on this device across launches. */
  id: string
  /** A readable name, such as the device model. Marks simulators and emulators. */
  name: string
  /** The operating system version, such as `18.2` or `15`. */
  systemVersion: string
}

/** Reads native UI state for Nitro DevTools in Debug builds. */
@Android({ language: 'kotlin', implementation: { className: 'HybridDevInspector' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridDevInspector',
  },
})
export declare class DevInspector extends HybridObject {
  /** Identifies this device. */
  static getDevice(): DevDevice
  /**
   * Describes the live native view hierarchy as JSON: UIKit windows on iOS, the Activity's
   * window on Android. The shape is `{ platform, unit, scale, windows: [{ key, root }] }`, and
   * each view has `type`, `baseType`, `frame` (`[x, y, width, height]` in window coordinates),
   * `hidden`, `alpha` and optional `props` and `children`.
   */
  static describeViews(): string
}
