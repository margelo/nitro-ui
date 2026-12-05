import { getInstance, loadRemote, registerRemotes } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { hotChangesPath } from './protocol'

type Remote = types.Remote

/** The part of React Refresh that the host's dev client installs as `globalThis.__reactRefresh`. */
interface RefreshRuntime {
  performReactRefresh(): unknown
}

// A failed poll, such as while the dev server restarts, tries again after this long.
const retryDelay = 2000

// The dev server holds a poll until the remote changes, so an answer without a change before this is unexpected.
const shortestPoll = 1000

// Modules that the host loaded from each remote, such as `mini/Greeting`, by remote name.
const loadedModules = new Map<string, Set<string>>()

// Remotes whose dev server the host polls, keyed by name and server.
const watchedRemotes = new Set<string>()

function isRefreshRuntime(value: unknown): value is RefreshRuntime {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return 'performReactRefresh' in value && typeof value.performReactRefresh === 'function'
}

function readVersion(body: unknown): number | undefined {
  if (typeof body !== 'object' || body === null || !('version' in body)) {
    return undefined
  }

  return typeof body.version === 'number' ? body.version : undefined
}

/** Returns the scheme, host and port of an HTTP URL. */
function serverOf(entry: string): string | undefined {
  const match = /^https?:\/\/[^/?#]+/.exec(entry)
  return match?.[0]
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

/** Whether the host still loads remote `name` from `server`. */
function isWatched(name: string, server: string): boolean {
  const remote = getInstance()?.options.remotes.find((registered) => registered.name === name)
  if (remote === undefined || !('entry' in remote)) {
    return false
  }

  return serverOf(remote.entry) === server
}

/** Remembers a module that the host loaded from a remote, to load it again when the remote changes. */
export function recordLoadedModule(remote: string, id: string): void {
  let modules = loadedModules.get(remote)
  if (modules === undefined) {
    modules = new Set()
    loadedModules.set(remote, modules)
  }

  modules.add(id)
}

/**
 * Registers a remote again, so that its next load runs its new bundle.
 * Module Federation warns about every replacement, which this one doesn't need.
 */
function replaceRemote(remote: Remote): void {
  const warn = console.warn
  console.warn = (...data: unknown[]) => {
    const replacing = data.some((part) => typeof part === 'string' && part.includes('is already registered'))
    if (replacing) {
      return
    }

    warn(...data)
  }

  try {
    registerRemotes([{ ...remote }], { force: true })
  } finally {
    console.warn = warn
  }
}

/**
 * Loads a changed remote and the modules the host loaded from it again. React Refresh then renders the new versions
 * of their components in place, keeping state as hot updates do for the host's own components.
 */
async function reloadRemote(name: string): Promise<void> {
  const remote = getInstance()?.options.remotes.find((registered) => registered.name === name)
  if (remote === undefined) {
    return
  }

  replaceRemote(remote)

  // Each module loads on its own, so one that fails, such as one the remote stopped exposing, doesn't stop the others.
  const failed: string[] = []
  let firstError: unknown
  for (const id of loadedModules.get(name) ?? []) {
    try {
      await loadRemote(id)
    } catch (error) {
      failed.push(id)
      firstError ??= error
    }
  }

  // A remote that failed to build fails for every module, so this reports it once.
  if (failed.length > 0) {
    console.error(`nitro-ui-mf: Reloading ${failed.join(', ')} failed.`, firstError)
  }

  const refresh: unknown = Reflect.get(globalThis, '__reactRefresh')
  if (!isRefreshRuntime(refresh)) {
    console.warn(`nitro-ui-mf: Remote ${name} changed, but React Refresh is not running. Reload the app to see the change.`)
    return
  }

  refresh.performReactRefresh()
}

/** Waits for the dev server to answer with the remote's latest version. */
async function latestVersion(server: string, after: number): Promise<number> {
  const response = await fetch(`${server}${hotChangesPath}?after=${after}`)
  if (!response.ok) {
    throw new Error(`${server}${hotChangesPath} answered with HTTP status ${response.status}.`)
  }

  const version = readVersion(await response.json())
  if (version === undefined) {
    throw new Error(`${server}${hotChangesPath} answered without a version. Serve the remote with \`nitro-ui-mf start\`.`)
  }

  return version
}

async function poll(name: string, server: string, version: number): Promise<void> {
  const key = `${name} ${server}`
  let current = version
  let failed = false

  while (isWatched(name, server)) {
    const started = Date.now()

    let latest: number
    try {
      latest = await latestVersion(server, current)
      failed = false
    } catch (error) {
      // Reports the first failure only, since the dev server can be stopped for a while.
      if (!failed) {
        console.error(`nitro-ui-mf: Watching remote ${name} for changes failed.`, error)
      }

      failed = true
      await delay(retryDelay)
      continue
    }

    if (latest <= current) {
      // A server other than `nitro-ui-mf start` can answer at once, which would poll it without a pause.
      if (Date.now() - started < shortestPoll) {
        await delay(retryDelay)
      }

      continue
    }

    current = latest
    try {
      await reloadRemote(name)
    } catch (error) {
      console.error(`nitro-ui-mf: Reloading remote ${name} failed.`, error)
    }
  }

  watchedRemotes.delete(key)
}

/**
 * Reloads a development remote that `nitro-ui-mf start` serves whenever its files change.
 * @param version The version of the remote that the host loaded.
 */
export function watchRemote(name: string, entry: string, version: number): void {
  const server = serverOf(entry)
  if (server === undefined) {
    return
  }

  const key = `${name} ${server}`
  if (watchedRemotes.has(key)) {
    return
  }

  watchedRemotes.add(key)
  void poll(name, server, version)
}
