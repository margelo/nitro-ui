import type * as Refresh from 'react-refresh/runtime'
import type * as Runtime from 'nitro-ui-runtime'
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
  /** The dev client's `nitro-ui-runtime`, which app.js imports in place of its own copy. */
  var __nitroUIRuntime: typeof Runtime
  var __REACT_DEVTOOLS_GLOBAL_HOOK__: { onCommitFiberRoot(...args: unknown[]): void }
}
