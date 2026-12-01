import { DevRuntime } from 'rolldown/experimental/runtime'
import type { Patch } from '../protocol'
import type { AcceptCallback, Hot } from './globals'
import type { RefreshBoundary } from './refreshRuntime'

class HotContext implements Hot {
  callbacks = new Map<string, AcceptCallback[]>()
  disposers: (() => void)[] = []

  constructor(readonly id: string) {}

  accept(callback?: AcceptCallback): void
  accept(dependency: string, callback?: AcceptCallback): void
  accept(dependencyOrCallback?: string | AcceptCallback, callback?: AcceptCallback): void {
    const id = typeof dependencyOrCallback === 'string' ? dependencyOrCallback : this.id
    const handler = typeof dependencyOrCallback === 'function' ? dependencyOrCallback : (callback ?? (() => {}))
    this.callbacks.set(id, [...(this.callbacks.get(id) ?? []), handler])
  }

  dispose(callback: () => void) {
    this.disposers.push(callback)
  }
}

/** React Refresh functions the update logic uses; the caller installs the Refresh hook first. */
export interface RefreshFunctions {
  refreshBoundary(id: string, exports: Record<string, unknown>): RefreshBoundary | undefined
  performReactRefresh(): unknown
}

export function createHMRWith(clientId: string, refresh: RefreshFunctions) {
  const { refreshBoundary, performReactRefresh } = refresh
  const runtime = new DevRuntime(clientId)
  const contexts = new Map<string, HotContext>()
  globalThis.__rolldown_runtime__ = runtime
  runtime.hooks = {
    createModuleHotContext(id) {
      const context = new HotContext(id)
      contexts.set(id, context)
      return context
    },
    onModuleCacheRemoval(id) {
      contexts.delete(id)
    },
  }

  return function applyUpdate(update: Patch) {
    const affected = new Set<string>()
    const accepted: { id: string; handlers: AcceptCallback[] }[] = []
    const boundaries = new Map<string, RefreshBoundary>()

    function accept(id: string, importer = id) {
      const handlers = contexts.get(importer)?.callbacks.get(id)
      if (handlers == null) return false
      accepted.push({ id: id, handlers: handlers })
      return true
    }

    // Follow importers until an HMR handler or React boundary accepts the change.
    function visit(id: string, ancestors: string[] = []): boolean {
      if (runtime.isExecuted(id) === false) return true
      if (ancestors.includes(id) === true) return false
      if (affected.has(id) === true) return true
      affected.add(id)

      if (accept(id) === true) return true
      const boundary = refreshBoundary(id, runtime.loadExports(id))
      if (boundary != null) {
        boundaries.set(id, boundary)
        return true
      }
      const importers = runtime.getImporters(id)
      return importers.length > 0 && importers.every((importer) =>
        accept(id, importer) || visit(importer, [...ancestors, id]),
      )
    }

    if (update.changedIds.every((id) => visit(id)) === false) return false
    globalThis.eval(update.code)
    for (const id of affected) {
      if (runtime.hasFactory(id) === false) return false
    }
    // Dispose and clear all affected modules before running any of them again.
    for (const id of affected) contexts.get(id)?.disposers.forEach((dispose) => dispose())
    for (const id of affected) runtime.removeModuleCache(id)
    for (const id of affected) runtime.initModule(id)
    // A changed export name or component family requires a full reload.
    for (const [id, previous] of boundaries) {
      const next = refreshBoundary(id, runtime.loadExports(id))
      if (next == null || next.size !== previous.size) return false
      for (const [name, family] of previous) {
        if (next.has(name) === false || next.get(name) !== family) return false
      }
    }
    for (const { id, handlers } of accepted) {
      const exports = runtime.loadExports(id)
      for (const handler of handlers) handler(exports)
    }
    performReactRefresh()
    return true
  }
}
