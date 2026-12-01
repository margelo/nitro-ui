import * as Refresh from 'react-refresh/runtime'

export { performReactRefresh, refreshBoundary, type RefreshBoundary } from './refreshRuntime'

// Install the Refresh hook before the renderer registers itself.
Refresh.injectIntoGlobalHook(globalThis)
globalThis.__reactRefresh = Refresh
