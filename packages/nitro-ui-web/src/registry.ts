import nitroCorePackage from 'nitro-core/package.json'
import { HybridObject } from './HybridObject'

/** A browser implementation of a Nitro spec class. */
export type HybridClass = abstract new (...args: never[]) => HybridObject

/**
 * The static members of a spec class. Check an implementation's statics with
 * `WebPlatform satisfies StaticMembers<typeof Platform>`.
 */
export type StaticMembers<SpecClass> = Omit<SpecClass, 'prototype'>

const hybridClasses = new Map<string, HybridClass>()

/**
 * Registers the browser implementation of a spec under its generated name,
 * which is the `nitro.json` namespace and the class name, for example `renderer.View`.
 * @throws If {@linkcode name} already has an implementation.
 */
export function registerHybridClass(name: string, hybridClass: HybridClass): void {
  if (hybridClasses.has(name)) {
    throw new Error(`A web implementation is already registered for ${name}.`)
  }
  hybridClasses.set(name, hybridClass)
}

class BoxedHybridObject<T extends HybridObject> {
  readonly #object: T

  constructor(object: T) {
    this.#object = object
  }

  unbox(): T {
    return this.#object
  }
}

/** The browser counterpart of the native `NitroModulesProxy` singleton that `nitro-core` reads. */
class NitroModulesProxy extends HybridObject {
  readonly buildType = __DEV__ ? 'debug' : 'release'
  readonly version = nitroCorePackage.version

  getHybridClass(name: string): HybridClass {
    const hybridClass = hybridClasses.get(name)
    if (hybridClass === undefined) {
      throw new Error(`${name} has no web implementation. Register one with registerHybridClass() from nitro-ui-web.`)
    }
    return hybridClass
  }

  hasHybridClass(name: string): boolean {
    return hybridClasses.has(name)
  }

  isHybridObject(object: object): boolean {
    return object instanceof HybridObject
  }

  getAllHybridClassNames(): string[] {
    return [...hybridClasses.keys()]
  }

  box<T extends HybridObject>(object: T): BoxedHybridObject<T> {
    return new BoxedHybridObject(object)
  }

  hasNativeState(object: unknown): boolean {
    return object instanceof HybridObject
  }

  updateMemorySize<T extends HybridObject>(object: T): T {
    return object
  }

  createNativeArrayBuffer(size: number): ArrayBuffer {
    return new ArrayBuffer(size)
  }

  debug_getTotalAllocatedHybridObjects(): number {
    return 0
  }
}

registerHybridClass('HybridObject', HybridObject)
registerHybridClass('NitroModulesProxy', NitroModulesProxy)

let installed = false

/** Installs `globalThis.NitroModulesProxy` before any bundle imports `nitro-core`. */
export function installNitroModulesProxy(): void {
  if (installed) return
  installed = true
  // The global's declared type is nitro-core's generic native proxy, which a browser class cannot spell.
  Object.defineProperty(globalThis, 'NitroModulesProxy', {
    value: new NitroModulesProxy(),
    configurable: true,
    enumerable: false,
    writable: false,
  })
}
