import { NitroModules } from 'nitro-modules'
import type { AnimationFrameScheduler, Logger, Performance, Timers } from 'react-nitro-core'
import { Networking as networking } from 'react-nitro-networking'
import type {} from './globals'
import { formatConsoleArguments } from './formatConsoleArguments'

globalThis.process = {
  env: { NODE_ENV: __DEV__ ? "development" : "production" }
}

const performance = NitroModules.createHybridObject<Performance>('Performance')
globalThis.performance = performance

const timers = NitroModules.createHybridObject<Timers>('Timers')
globalThis.setTimeout = (callback, ms) => {
  return timers.setTimeout(callback, ms)
}
globalThis.clearTimeout = (timeoutId) => {
  return timers.clearTimeout(timeoutId)
}
globalThis.setInterval = (callback, ms) => {
  return timers.setInterval(callback, ms)
}
globalThis.clearInterval = (timeoutId) => {
  return timers.clearInterval(timeoutId)
}

globalThis.fetch = (url) => networking.fetch(url)

const animationFrameScheduler = NitroModules.createHybridObject<AnimationFrameScheduler>('AnimationFrameScheduler')
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  return animationFrameScheduler.cancelAnimationFrame(handle)
}

const logger = NitroModules.createHybridObject<Logger>('Logger')
globalThis.console = {
  ...globalThis.console,
  log: (...data) => logger.info(formatConsoleArguments(data)),
  debug: (...data) => logger.debug(formatConsoleArguments(data)),
  info: (...data) => logger.info(formatConsoleArguments(data)),
  warn: (...data) => logger.warn(formatConsoleArguments(data)),
  error: (...data) => logger.error(formatConsoleArguments(data)),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
