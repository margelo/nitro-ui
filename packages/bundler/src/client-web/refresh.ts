import * as Refresh from 'react-refresh/runtime'

// Install the Refresh hook before react-dom registers itself.
Refresh.injectIntoGlobalHook(window)
globalThis.__reactRefresh = Refresh
