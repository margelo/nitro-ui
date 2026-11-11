import type { HybridObject } from 'nitro-modules'

/** Covers the app while its bundle loads or an HMR update runs. */
export interface DevLoadingView extends HybridObject<{ ios: 'swift' }> {
  /** Shows the indicator while a new bundle loads. */
  showReload(): void
  /** Shows the indicator during an in-place update. */
  showRefresh(): void
  /** Animates the indicator away. */
  hide(): void
}
