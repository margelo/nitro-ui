import { URL, URLSearchParams } from './webURL'
import { AnimationFrameScheduler, Logger, Performance, Timers } from 'nitro-ui-core'
import { installNetworkingGlobals } from 'nitro-networking/installNetworkingGlobals'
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

globalThis.process = {
  env: "development"
}

// As in React Native, libraries that check `typeof window` to tell a client from a server see a client.
globalThis.window = globalThis
globalThis.self = globalThis
// Libraries such as Firebase read navigator.userAgent once they find a window.
globalThis.navigator = { product: 'NitroUI', userAgent: 'NitroUI' }

const performance = new Performance()
globalThis.performance = performance

// Matching the DOM typings, the delay is optional and clearing an undefined ID does nothing.
const timers = new Timers()
globalThis.setTimeout = (callback, ms = 0) => {
  return timers.setTimeout(callback, ms)
}
globalThis.clearTimeout = (timeoutId) => {
  if (timeoutId !== undefined) timers.clearTimeout(timeoutId)
}
globalThis.setInterval = (callback, ms = 0) => {
  return timers.setInterval(callback, ms)
}
globalThis.clearInterval = (intervalId) => {
  if (intervalId !== undefined) timers.clearInterval(intervalId)
}

globalThis.URL = URL
globalThis.URLSearchParams = URLSearchParams

installNetworkingGlobals()

const animationFrameScheduler = new AnimationFrameScheduler()
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  if (handle !== undefined) animationFrameScheduler.cancelAnimationFrame(handle)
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
