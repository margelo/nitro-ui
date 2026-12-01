// The in-app half of Nitro DevTools. The dev client imports this before React Refresh and the app
// bundle, so its hooks see React load, every `fetch`, console call and MMKV store.
import { DevInspector, DevMenu } from 'react-nitro-dev'
import type { RPCResult } from '../protocol'
import { installConsole } from './console'
import { installNavigation } from './navigation'
import { installNetwork } from './network'
import { installReact } from './react'
import { installStorage } from './storage'
import { registerRPC, startTransport } from './transport'

const steps: [string, () => void][] = [
  // Console first, so the React DevTools hook wraps it and adds component stacks to warnings.
  ['console', installConsole],
  ['react', installReact],
  ['network', installNetwork],
  ['storage', installStorage],
  ['navigation', installNavigation],
]
for (const [name, install] of steps) {
  try {
    install()
  } catch (error) {
    // console.info, not warn: warnings open the in-app overlay.
    console.info(`[Nitro DevTools] Could not set up ${name}:`, error instanceof Error ? error.message : error)
  }
}

registerRPC('nativeViews.describe', (): RPCResult<'nativeViews.describe'> => DevInspector.describeViews())
registerRPC('devMenu.toggle', (): RPCResult<'devMenu.toggle'> => {
  DevMenu.toggle()
  return true
})

startTransport()
