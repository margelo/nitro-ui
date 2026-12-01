import { rpcParams, type RPCResult, type StorageEntry, type StorageValueType, type StoreSummary } from '../protocol'
import { registerRPC, send } from './transport'

/** The parts of a `react-nitro-mmkv` store that DevTools reads and writes. */
interface Store {
  readonly id: string
  readonly length: number
  readonly byteSize: number
  set(key: string, value: string | number | boolean | ArrayBuffer): void
  getString(key: string): string | undefined
  getNumber(key: string): number | undefined
  getBoolean(key: string): boolean | undefined
  getBuffer(key: string): ArrayBuffer | undefined
  remove(key: string): boolean
  getAllKeys(): string[]
  clearAll(): void
}

const storeMethods = ['set', 'getString', 'getNumber', 'getBoolean', 'getBuffer', 'remove', 'getAllKeys', 'clearAll'] as const

function isStore(value: unknown): value is Store {
  if (typeof value !== 'object' || value === null) return false
  return storeMethods.every((name) => typeof Reflect.get(value, name) === 'function')
}

const stores = new Map<string, Store>()
// MMKV keeps raw bytes without a type, so remember the types of writes DevTools sees.
const knownTypes = new Map<string, Map<string, StorageValueType>>()
const pendingChanges = new Set<string>()
let changeTimer: ReturnType<typeof setTimeout> | undefined
let MMKVClass: unknown

function summaries(): StoreSummary[] {
  const list = [...stores.values()].map((store) => ({ id: store.id, length: store.length, byteSize: store.byteSize }))
  return list.sort((a, b) => a.id.localeCompare(b.id))
}

function typesFor(id: string) {
  const existing = knownTypes.get(id)
  if (existing !== undefined) return existing
  const types = new Map<string, StorageValueType>()
  knownTypes.set(id, types)
  return types
}

function notifyChange(id: string) {
  pendingChanges.add(id)
  changeTimer ??= setTimeout(() => {
    changeTimer = undefined
    for (const changed of pendingChanges) send({ type: 'storage.changed', data: { id: changed } })
    pendingChanges.clear()
  }, 100)
}

function valueType(value: unknown): StorageValueType {
  if (typeof value === 'string') return 'string'
  if (typeof value === 'number') return 'number'
  if (typeof value === 'boolean') return 'boolean'
  return 'buffer'
}

// HybridObject prototypes are read-only, but each instance is extensible, so own properties
// shadow the write methods to report changes.
function instrument(store: Store) {
  const proto: unknown = Object.getPrototypeOf(store)
  if (typeof proto !== 'object' || proto === null) return
  for (const name of ['set', 'remove', 'clearAll'] as const) {
    const original: unknown = Reflect.get(proto, name)
    if (typeof original !== 'function') continue
    Object.defineProperty(store, name, {
      configurable: true,
      writable: true,
      value: (...args: unknown[]) => {
        const result: unknown = Reflect.apply(original, store, args)
        const id = store.id
        if (name === 'set') typesFor(id).set(String(args[0]), valueType(args[1]))
        else if (name === 'remove') typesFor(id).delete(String(args[0]))
        else knownTypes.delete(id)
        notifyChange(id)
        return result
      },
    })
  }
}

function track(value: unknown) {
  if (!isStore(value) || stores.has(value.id)) return
  instrument(value)
  stores.set(value.id, value)
  send({ type: 'storage.stores', data: summaries() })
}

// Generated Nitro bindings look their class up once with `NitroModules.getHybridClass(name)`, and
// NitroModules is the global `NitroModulesProxy`. The dev client runs before the app, so wrapping
// that lookup sees every MMKV store the app opens.
function hookStoreClass() {
  const proxy: unknown = Reflect.get(globalThis, 'NitroModulesProxy')
  if (typeof proxy !== 'object' || proxy === null) return
  const lookup: unknown = Reflect.get(proxy, 'getHybridClass')
  if (typeof lookup !== 'function') return
  Object.defineProperty(proxy, 'getHybridClass', {
    configurable: true,
    writable: true,
    value: (name: unknown) => {
      const hybridClass: unknown = Reflect.apply(lookup, proxy, [name])
      if (name !== 'storage.MMKV' || typeof hybridClass !== 'function') return hybridClass
      MMKVClass = hybridClass
      return new Proxy(hybridClass, {
        construct(target, args) {
          const store: unknown = Reflect.construct(target, args)
          track(store)
          return typeof store === 'object' && store !== null ? store : {}
        },
      })
    },
  })
}

function attempt<T>(read: () => T): T | undefined {
  try {
    return read()
  } catch {
    return undefined
  }
}

// MMKV stores strings and buffers alike, so a printable string is the most likely reading.
// Numbers are 8-byte doubles and booleans a single byte.
function inferType(store: Store, key: string): StorageValueType {
  const text = attempt(() => store.getString(key))
  if (text !== undefined && text.length > 0 && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F�]/.test(text)) return 'string'
  const number = attempt(() => store.getNumber(key))
  if (number !== undefined && Number.isFinite(number) && number !== 0) return 'number'
  const bool = attempt(() => store.getBoolean(key))
  if (bool !== undefined && (number === undefined || number === 0)) return 'boolean'
  return text === '' ? 'string' : 'buffer'
}

function readEntry(store: Store, key: string): StorageEntry {
  const known = knownTypes.get(store.id)?.get(key)
  const type = known ?? inferType(store, key)
  const inferred = known === undefined
  switch (type) {
    case 'string': {
      const value = store.getString(key) ?? null
      return { key: key, type: type, inferred: inferred, value: value, size: value?.length }
    }
    case 'number':
      return { key: key, type: type, inferred: inferred, value: store.getNumber(key) ?? null }
    case 'boolean':
      return { key: key, type: type, inferred: inferred, value: store.getBoolean(key) ?? null }
    case 'buffer':
      return { key: key, type: type, inferred: inferred, value: null, size: store.getBuffer(key)?.byteLength }
  }
}

function requireStore(id: string) {
  const store = stores.get(id)
  if (store === undefined) throw new Error(`The store ${id} is not open`)
  return store
}

export function installStorage() {
  hookStoreClass()

  registerRPC('storage.list', (): RPCResult<'storage.list'> => summaries())
  registerRPC('storage.open', (params): RPCResult<'storage.open'> => {
    const trimmed = rpcParams['storage.open'].parse(params).id.trim()
    if (trimmed === '') throw new Error('Enter a store ID')
    if (!stores.has(trimmed)) {
      if (typeof MMKVClass !== 'function') throw new Error('The app has not loaded react-nitro-mmkv')
      track(Reflect.construct(MMKVClass, [{ id: trimmed }]))
    }
    return summaries()
  })
  registerRPC('storage.entries', (params): RPCResult<'storage.entries'> => {
    const { id } = rpcParams['storage.entries'].parse(params)
    const store = requireStore(id)
    const keys = store.getAllKeys().sort()
    return {
      summary: { id: id, length: store.length, byteSize: store.byteSize },
      entries: keys.map((key) => readEntry(store, key)),
    }
  })
  registerRPC('storage.set', (params): RPCResult<'storage.set'> => {
    const { id, key, type, value } = rpcParams['storage.set'].parse(params)
    const store = requireStore(id)
    if (key === '') throw new Error('The key must not be empty')
    if (type === 'number') {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error(`${String(value)} is not a number`)
      store.set(key, number)
    } else if (type === 'boolean') {
      store.set(key, value === true || value === 'true')
    } else if (type === 'string') {
      store.set(key, String(value))
    } else {
      throw new Error('DevTools cannot edit buffers')
    }
    return true
  })
  registerRPC('storage.remove', (params): RPCResult<'storage.remove'> => {
    const { id, key } = rpcParams['storage.remove'].parse(params)
    return requireStore(id).remove(key)
  })
  registerRPC('storage.clear', (params): RPCResult<'storage.clear'> => {
    requireStore(rpcParams['storage.clear'].parse(params).id).clearAll()
    return true
  })
}
