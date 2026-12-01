import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DevErrors'

/** Receives development errors for the in-app sheet. */
@Android({ language: 'kotlin', implementation: { className: 'HybridDevErrors' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridDevErrors',
  },
})
export declare class DevErrors extends HybridObject {
  /** Handles the dev reload shortcut and error sheet button. */
  static setOnReload(onReload?: () => void): void
  /** Sets the server that resolves stack frames to original source. */
  static configure(serverURL: string): void
  /** Adds a report; matching messages increase its repeat count. */
  static show(message: string, title: string): void
  /** Clears errors and closes the sheet. */
  static hide(): void
  /** Shows a build error that stays open at full height until {@linkcode hideBuildError}. */
  static showBuildError(title: string, message: string): void
  /** Closes the build error after an update builds again. */
  static hideBuildError(): void
}
