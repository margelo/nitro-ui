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

// Browsers already provide these globals, and their own versions do more than the ones built on Nitro modules.
// Native browser APIs also reject stand-ins, such as an `AbortSignal` passed to `addEventListener`.
const isBrowser = 'document' in globalThis
const hostConsole = globalThis.console

function reportConsole(level: ConsoleLevel, data: unknown[]) {
  const message = formatConsoleArguments(data)
  if (isBrowser) hostConsole[level](...data)
  else Logger[level](message)
  if (consoleListeners.size === 0) return
  const stack = new Error().stack?.split('\n').slice(3).join('\n') ?? ''
  for (const listener of consoleListeners) listener(level, message, stack)
}

globalThis.process = {
  env: "development"
}

if (isBrowser === false) {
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

  globalThis.queueMicrotask = HermesInternal.enqueueJob
}

const console: typeof globalThis.console = {
  ...hostConsole,
  assert: (condition, ...data) => {
    if (condition) return
    if (typeof data[0] === 'string') data[0] = `Assertion failed: ${data[0]}`
    else if (data.length > 0) data.unshift('Assertion failed:')
    else data.push('Assertion failed')
    reportConsole('error', data)
  },
  warn: (...data) => reportConsole('warn', data),
  error: (...data) => reportConsole('error', data),
}
if (isBrowser === false) {
  console.log = (...data) => Logger.info(formatConsoleArguments(data))
  console.debug = (...data) => Logger.debug(formatConsoleArguments(data))
  console.info = (...data) => Logger.info(formatConsoleArguments(data))
}
globalThis.console = console
