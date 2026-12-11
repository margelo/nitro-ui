import type * as Refresh from 'react-refresh/runtime'
import type { DevRuntime } from 'rolldown/experimental/runtime'

/** Receives the new exports of an accepted module. */
export type AcceptCallback = (exports: Record<string, unknown>) => void

/** Hot module replacement for one module. */
export interface Hot {
  /** Accepts updates to this module. */
  accept(callback?: AcceptCallback): void
  /** Accepts updates to a dependency by module ID. */
  accept(dependency: string, callback?: AcceptCallback): void
  /** Runs before an update re-runs this module. */
  dispose(callback: () => void): void
}

declare global {
  interface ImportMeta {
    /** Only set in bundles from the dev server. */
    hot?: Hot
  }

  var __rolldown_runtime__: DevRuntime
  var __reactRefresh: typeof Refresh
  /** The latest widgets bundle on the dev server, for nitro-ui-widgets to install. */
  var __nitroUIWidgetsDevBundle: string | undefined
  /** Installed by nitro-ui-widgets in development. */
  var __nitroUIWidgetsInstallDevBundle: ((url: string) => void) | undefined
  /** Installed by nitro-ui-widgets/preview when the dev menu opens Widget Preview. */
  var __nitroUIWidgetPreviewOpen: (() => void) | undefined
  var __nitroUIWidgetPreviewClose: (() => void) | undefined
  var __nitroUIWidgetPreviewIsOpen: (() => boolean) | undefined
  var __REACT_DEVTOOLS_GLOBAL_HOOK__: { onCommitFiberRoot(...args: unknown[]): void }
}
