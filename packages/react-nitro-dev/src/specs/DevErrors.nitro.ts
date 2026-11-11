import type { HybridObject } from 'nitro-modules'

/** Receives development errors for the in-app sheet. */
export interface DevErrors extends HybridObject<{ ios: 'swift' }> {
  /** Handles the dev reload shortcut and error sheet button. */
  setOnReload(onReload?: () => void): void
  /** Sets the server that resolves stack frames to original source. */
  configure(serverURL: string): void
  /** Adds a report; matching messages increase its repeat count. */
  show(message: string, title: string): void
  /** Clears errors and closes the sheet. */
  hide(): void
  /** Shows a build error that stays open at full height until {@linkcode hideBuildError}. */
  showBuildError(title: string, message: string): void
  /** Closes the build error after an update builds again. */
  hideBuildError(): void
}
