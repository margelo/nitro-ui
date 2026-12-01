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

type ConsoleOutputLevel = 'log' | 'info' | 'debug' | 'warn' | 'error'
const outputListeners = new Set<(level: ConsoleOutputLevel, message: string) => void>()

/** Receives every console message, including failed assertions as errors. */
export function addConsoleOutputListener(listener: (level: ConsoleOutputLevel, message: string) => void) {
  outputListeners.add(listener)
  return () => { outputListeners.delete(listener) }
}

function writeConsole(level: ConsoleOutputLevel, message: string) {
  Logger[level === 'log' ? 'info' : level](message)
  for (const listener of outputListeners) listener(level, message)
}

function reportConsole(level: ConsoleLevel, data: unknown[]) {
  const message = formatConsoleArguments(data)
  writeConsole(level, message)
  if (consoleListeners.size === 0) return
  const stack = new Error().stack?.split('\n').slice(3).join('\n') ?? ''
  for (const listener of consoleListeners) listener(level, message, stack)
}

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
  log: (...data) => writeConsole('log', formatConsoleArguments(data)),
  debug: (...data) => writeConsole('debug', formatConsoleArguments(data)),
  info: (...data) => writeConsole('info', formatConsoleArguments(data)),
  warn: (...data) => reportConsole('warn', data),
  error: (...data) => reportConsole('error', data),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
