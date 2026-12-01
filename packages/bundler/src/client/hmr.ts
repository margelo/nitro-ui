import { createHMRWith } from './hmrCore'
import { performReactRefresh, refreshBoundary } from './refresh'

export function createHMR(clientId: string) {
  return createHMRWith(clientId, { refreshBoundary: refreshBoundary, performReactRefresh: performReactRefresh })
}
