import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DevLoadingView'

/** Covers the app while its bundle loads or an HMR update runs. */
@Android({ language: 'kotlin', implementation: { className: 'HybridDevLoadingView' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridDevLoadingView',
  },
})
export declare class DevLoadingView extends HybridObject {
  /** Shows the indicator while a new bundle loads. */
  static showReload(): void
  /** Shows the indicator during an in-place update. */
  static showRefresh(): void
  /** Animates the indicator away. */
  static hide(): void
}
