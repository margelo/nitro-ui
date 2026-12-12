import { AnimationFrameScheduler } from 'nitro-ui-core'
import { installNetworkingGlobals } from 'nitro-networking/installNetworkingGlobals'
import type {} from './globals'
import './installHeadlessGlobals'

export { addConsoleWarningAndErrorListener } from './installHeadlessGlobals'

installNetworkingGlobals()

const animationFrameScheduler = new AnimationFrameScheduler()
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  if (handle !== undefined) animationFrameScheduler.cancelAnimationFrame(handle)
}
