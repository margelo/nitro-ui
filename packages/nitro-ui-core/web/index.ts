import { browser, HybridObject, registerHybridClass, reportUIError, type StaticMembers } from 'nitro-ui-web'
import type { AnimationFrameScheduler } from '../src/specs/AnimationFrameScheduler.nitro'
import type { Linking } from '../src/specs/Linking.nitro'
import type { Logger } from '../src/specs/Logger.nitro'
import type { NativeURL } from '../src/specs/NativeURL.nitro'
import type { NativeURLSearchParams } from '../src/specs/NativeURLSearchParams.nitro'
import type { Performance } from '../src/specs/Performance.nitro'
import type { Platform } from '../src/specs/Platform.nitro'
import type { Timers } from '../src/specs/Timers.nitro'

class WebPlatform extends HybridObject implements Platform {
  static readonly OS = 'web'
}

class WebLogger extends HybridObject implements Logger {
  static debug(message: string) {
    browser.console.debug(message)
  }

  static info(message: string) {
    browser.console.info(message)
  }

  static warn(message: string) {
    browser.console.warn(message)
  }

  static error(message: string) {
    browser.console.error(message)
  }
}

function epochNow() {
  return browser.performance.timeOrigin + browser.performance.now()
}

class WebPerformance extends HybridObject implements Performance {
  readonly #start = browser.performance.now()
  readonly timeOrigin = epochNow()

  now() {
    return browser.performance.now() - this.#start
  }
}

const maxTimerDelay = 0x7fffffff

function timerDelay(ms: number) {
  if (Number.isFinite(ms) === false || ms < 0 || ms > maxTimerDelay) return 0
  return ms
}

function runCallback(callback: () => void) {
  try {
    callback()
  } catch (error) {
    reportUIError(error)
  }
}

class WebTimers extends HybridObject implements Timers {
  readonly #timeouts = new Set<number>()
  readonly #intervals = new Set<number>()

  setTimeout(callback: () => void, ms: number) {
    const id = browser.setTimeout(() => {
      this.#timeouts.delete(id)
      runCallback(callback)
    }, timerDelay(ms))
    this.#timeouts.add(id)
    return id
  }

  setInterval(callback: () => void, ms: number) {
    const id = browser.setInterval(() => runCallback(callback), Math.max(1, timerDelay(ms)))
    this.#intervals.add(id)
    return id
  }

  // The browser shares one ID space between timeouts and intervals, so either method cancels both.
  clearTimeout(id: number) {
    this.#clear(id)
  }

  clearInterval(id: number) {
    this.#clear(id)
  }

  override dispose() {
    for (const id of this.#timeouts) browser.clearTimeout(id)
    for (const id of this.#intervals) browser.clearInterval(id)
    this.#timeouts.clear()
    this.#intervals.clear()
  }

  #clear(id: number) {
    if (this.#timeouts.delete(id)) browser.clearTimeout(id)
    if (this.#intervals.delete(id)) browser.clearInterval(id)
  }
}

class WebAnimationFrameScheduler extends HybridObject implements AnimationFrameScheduler {
  readonly #start = browser.performance.now()
  readonly #pending = new Set<number>()

  requestAnimationFrame(callback: (timestamp: number) => void) {
    const id = browser.requestAnimationFrame((time) => {
      this.#pending.delete(id)
      runCallback(() => callback(Math.max(0, time - this.#start)))
    })
    this.#pending.add(id)
    return id
  }

  cancelAnimationFrame(id: number) {
    if (this.#pending.delete(id)) browser.cancelAnimationFrame(id)
  }

  override dispose() {
    for (const id of this.#pending) browser.cancelAnimationFrame(id)
    this.#pending.clear()
  }
}

class WebLinking extends HybridObject implements Linking {
  static openURL(url: string) {
    // `noopener` makes window.open return null even on success, so detach the opener afterwards.
    const opened = window.open(url, '_blank')
    if (opened === null) return Promise.reject(new Error(`The browser blocked opening ${url}.`))
    opened.opener = null
    return Promise.resolve()
  }
}

class WebNativeURL extends HybridObject implements NativeURL {
  readonly #url: URL

  constructor(url: URL) {
    super()
    this.#url = url
  }

  static parse(input: string, base?: string) {
    const url = browser.URL.parse(input, base)
    if (url === null) return undefined
    return new WebNativeURL(url)
  }

  static canParse(input: string, base?: string) {
    return browser.URL.canParse(input, base)
  }

  get origin() {
    return this.#url.origin
  }

  get href() {
    return this.#url.href
  }

  setHref(value: string) {
    try {
      this.#url.href = value
      return true
    } catch {
      return false
    }
  }

  get protocol() {
    return this.#url.protocol
  }

  set protocol(value: string) {
    this.#url.protocol = value
  }

  get username() {
    return this.#url.username
  }

  set username(value: string) {
    this.#url.username = value
  }

  get password() {
    return this.#url.password
  }

  set password(value: string) {
    this.#url.password = value
  }

  get host() {
    return this.#url.host
  }

  set host(value: string) {
    this.#url.host = value
  }

  get hostname() {
    return this.#url.hostname
  }

  set hostname(value: string) {
    this.#url.hostname = value
  }

  get port() {
    return this.#url.port
  }

  set port(value: string) {
    this.#url.port = value
  }

  get pathname() {
    return this.#url.pathname
  }

  set pathname(value: string) {
    this.#url.pathname = value
  }

  get search() {
    return this.#url.search
  }

  set search(value: string) {
    this.#url.search = value
  }

  get hash() {
    return this.#url.hash
  }

  set hash(value: string) {
    this.#url.hash = value
  }
}

class WebNativeURLSearchParams extends HybridObject implements NativeURLSearchParams {
  #params: URLSearchParams

  constructor(query: string) {
    super()
    this.#params = new browser.URLSearchParams(query)
  }

  get size() {
    return this.#params.size
  }

  reset(query: string) {
    this.#params = new browser.URLSearchParams(query)
  }

  append(name: string, value: string) {
    this.#params.append(name, value)
  }

  remove(name: string, value?: string) {
    this.#params.delete(name, value)
  }

  get(name: string) {
    return this.#params.get(name) ?? undefined
  }

  getAll(name: string) {
    return this.#params.getAll(name)
  }

  has(name: string, value?: string) {
    return this.#params.has(name, value)
  }

  set(name: string, value: string) {
    this.#params.set(name, value)
  }

  sort() {
    this.#params.sort()
  }

  serialize() {
    return this.#params.toString()
  }

  entry(index: number): [string, string] {
    let position = 0
    for (const entry of this.#params) {
      if (position === index) return entry
      position += 1
    }
    throw new RangeError(`URLSearchParams entry ${index} is out of range for ${this.#params.size} entries.`)
  }
}

registerHybridClass('core.AnimationFrameScheduler', WebAnimationFrameScheduler)
registerHybridClass('core.Linking', WebLinking satisfies StaticMembers<typeof Linking>)
registerHybridClass('core.Logger', WebLogger satisfies StaticMembers<typeof Logger>)
registerHybridClass('core.NativeURL', WebNativeURL satisfies StaticMembers<typeof NativeURL>)
registerHybridClass('core.NativeURLSearchParams', WebNativeURLSearchParams)
registerHybridClass('core.Performance', WebPerformance)
registerHybridClass('core.Platform', WebPlatform satisfies StaticMembers<typeof Platform>)
registerHybridClass('core.Timers', WebTimers)
