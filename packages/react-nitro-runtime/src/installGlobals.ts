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

// Logger's static host functions ignore `this`, so read them once instead of through the re-export getters per call.
const { debug, info, warn, error } = Logger
globalThis.console = {
  ...globalThis.console,
  log: (...data) => info(formatConsoleArguments(data)),
  debug: (...data) => debug(formatConsoleArguments(data)),
  info: (...data) => info(formatConsoleArguments(data)),
  warn: (...data) => warn(formatConsoleArguments(data)),
  error: (...data) => error(formatConsoleArguments(data)),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
