import * as Refresh from 'react-refresh/runtime'

export { performReactRefresh } from 'react-refresh/runtime'
export type RefreshBoundary = Map<string, Refresh.Family | void>

declare global {
  var __reactRefresh: typeof Refresh
}

// Install the Refresh hook before the renderer registers itself.
Refresh.injectIntoGlobalHook(globalThis)
globalThis.__reactRefresh = Refresh

// Mixed exports must update their importers too.
export function refreshBoundary(id: string, exports: Record<string, unknown>): RefreshBoundary | undefined {
  const entries = Object.entries(exports).filter(([name]) => name !== '__esModule')
  if (entries.length === 0 || entries.every(([, value]) => Refresh.isLikelyComponentType(value)) === false) return
  return new Map(entries.map(([name, value]) => {
    Refresh.register(value, `${id} export ${name}`)
    return [name, Refresh.getFamilyByType(value)]
  }))
}
