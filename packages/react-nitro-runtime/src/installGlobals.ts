import { AnimationFrameScheduler, Logger, Performance, Timers } from 'react-nitro-core'
import { Networking } from 'react-nitro-networking'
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

globalThis.fetch = (url, options) => Networking.fetch(url, options)

const animationFrameScheduler = new AnimationFrameScheduler()
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  return animationFrameScheduler.cancelAnimationFrame(handle)
}

globalThis.console = {
  ...globalThis.console,
  log: (...data) => Logger.info(formatConsoleArguments(data)),
  debug: (...data) => Logger.debug(formatConsoleArguments(data)),
  info: (...data) => Logger.info(formatConsoleArguments(data)),
  warn: (...data) => Logger.warn(formatConsoleArguments(data)),
  error: (...data) => Logger.error(formatConsoleArguments(data)),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
