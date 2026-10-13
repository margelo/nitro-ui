import { AnimationFrameScheduler, Logger, Performance, Timers } from 'react-nitro-core'
import { Networking as networking } from 'react-nitro-networking'
import type {} from './globals'
import { formatConsoleArguments } from './formatConsoleArguments'

globalThis.process = {
  env: "development"
}

const performance = new Performance()
globalThis.performance = performance

const timers = new Timers()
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

const animationFrameScheduler = new AnimationFrameScheduler()
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  return animationFrameScheduler.cancelAnimationFrame(handle)
}

const logger = new Logger()
globalThis.console = {
  ...globalThis.console,
  log: (...data) => logger.info(formatConsoleArguments(data)),
  debug: (...data) => logger.debug(formatConsoleArguments(data)),
  info: (...data) => logger.info(formatConsoleArguments(data)),
  warn: (...data) => logger.warn(formatConsoleArguments(data)),
  error: (...data) => logger.error(formatConsoleArguments(data)),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
