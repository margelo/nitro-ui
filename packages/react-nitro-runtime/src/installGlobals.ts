import { URL, URLSearchParams } from './webURL'
import { AnimationFrameScheduler, Logger, Performance, Timers } from 'react-nitro-core'
import { installNetworkingGlobals } from 'react-nitro-networking/installNetworkingGlobals'
import type {} from './globals'
import { formatConsoleArguments } from './formatConsoleArguments'

type ConsoleLevel = 'warn' | 'error'
const consoleListeners = new Set<(level: ConsoleLevel, message: string, stack: string) => void>()

export function addConsoleWarningAndErrorListener(listener: (level: ConsoleLevel, message: string, stack: string) => void) {
  consoleListeners.add(listener)
  return () => { consoleListeners.delete(listener) }
}

function reportConsole(level: ConsoleLevel, data: unknown[]) {
  const message = formatConsoleArguments(data)
  Logger[level](message)
  if (consoleListeners.size === 0) return
  const stack = new Error().stack?.split('\n').slice(3).join('\n') ?? ''
  for (const listener of consoleListeners) listener(level, message, stack)
}

// Like React Native, alias `window` to the global object. Libraries use
// `typeof window === 'undefined'` to detect server rendering and would otherwise
// disable client behavior. There is no DOM, so `window.addEventListener` and
// `window.document` stay undefined, as they are in React Native.
globalThis.window = globalThis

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

globalThis.URL = URL
globalThis.URLSearchParams = URLSearchParams

installNetworkingGlobals()

const animationFrameScheduler = new AnimationFrameScheduler()
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  return animationFrameScheduler.cancelAnimationFrame(handle)
}

globalThis.console = {
  ...globalThis.console,
  assert: (condition, ...data) => {
    if (condition) return
    if (typeof data[0] === 'string') data[0] = `Assertion failed: ${data[0]}`
    else if (data.length > 0) data.unshift('Assertion failed:')
    else data.push('Assertion failed')
    reportConsole('error', data)
  },
  log: (...data) => Logger.info(formatConsoleArguments(data)),
  debug: (...data) => Logger.debug(formatConsoleArguments(data)),
  info: (...data) => Logger.info(formatConsoleArguments(data)),
  warn: (...data) => reportConsole('warn', data),
  error: (...data) => reportConsole('error', data),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
