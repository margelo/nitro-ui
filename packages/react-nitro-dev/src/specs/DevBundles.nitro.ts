import type { HybridObject } from 'nitro-modules'

/** Controls the native Debug launcher and reports the bundle it opened. */
export interface DevBundles extends HybridObject<{ ios: 'swift' }> {
  /** Returns the server selected by the native launcher. */
  getServerURL(): string
  /** Whether native startup loaded the saved scripts for this server. */
  isSavedBundle(): boolean
  /** Whether native startup has run the app bundle. */
  hasAppBundle(): boolean
  /**
   * Lists available servers and saved bundles, then calls {@linkcode onOpen} with the chosen URL and whether to open its saved bundle first.
   * Shows a close button when {@linkcode onClose} is set.
   */
  showLauncher(onOpen: (serverURL: string, useSavedBundle: boolean) => void, onClose?: () => void): void
  /** Makes the next {@linkcode showLauncher} call select this server, even in a new runtime. */
  openAfterRestart(serverURL: string, useSavedBundle: boolean): void
  /** Closes the saved bundle list. */
  hideLauncher(): void
}
