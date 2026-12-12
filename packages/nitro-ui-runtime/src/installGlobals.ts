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

type ErrorHandler = (error: unknown, isFatal: boolean) => void

const logError: ErrorHandler = (error) => {
  const componentStack: unknown = error instanceof Error ? Reflect.get(error, 'componentStack') : undefined
  if (typeof componentStack === 'string') console.error(error, componentStack)
  else console.error(error)
}
let errorHandler = logError

/** Passes an error nothing else caught to the global handler, and logs natively if the handler throws. */
function reportUncaughtError(error: unknown, isFatal: boolean) {
  try {
    errorHandler(error, isFatal)
  } catch (handlerError) {
    Logger.error(formatConsoleArguments(['The global error handler threw:', handlerError, 'while handling:', error]))
  }
}

// React Native's shape, so error reporting libraries that look for `ErrorUtils` find it.
globalThis.ErrorUtils = {
  setGlobalHandler: (handler) => {
    errorHandler = handler
  },
  getGlobalHandler: () => errorHandler,
  reportError: (error) => reportUncaughtError(error, false),
  reportFatalError: (error) => reportUncaughtError(error, true),
}

function guard<Args extends unknown[]>(callback: (...args: Args) => void): (...args: Args) => void {
  // Reject a non-function when it's scheduled, as the native call would, rather than when the wrapper runs.
  if (typeof callback !== 'function') throw new TypeError('The callback must be a function.')
  return (...args) => {
    try {
      callback(...args)
    } catch (error) {
      reportUncaughtError(error, false)
    }
  }
}

globalThis.process = {
  env: "development"
}

const performance = new Performance()
globalThis.performance = performance

// Matching the DOM typings, the delay is optional and clearing an undefined ID does nothing.
const timers = new Timers()
globalThis.setTimeout = (callback, ms = 0) => {
  return timers.setTimeout(guard(callback), ms)
}
globalThis.clearTimeout = (timeoutId) => {
  if (timeoutId !== undefined) timers.clearTimeout(timeoutId)
}
globalThis.setInterval = (callback, ms = 0) => {
  return timers.setInterval(guard(callback), ms)
}
globalThis.clearInterval = (intervalId) => {
  if (intervalId !== undefined) timers.clearInterval(intervalId)
}

globalThis.URL = URL
globalThis.URLSearchParams = URLSearchParams

installNetworkingGlobals()

const animationFrameScheduler = new AnimationFrameScheduler()
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(guard(callback))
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

globalThis.queueMicrotask = (callback) => {
  HermesInternal.enqueueJob(guard(callback))
}
