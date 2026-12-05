/**
 * The base class of every browser implementation of a Nitro spec.
 * Generated `#nitro/*` modules receive these classes from the web {@linkcode NitroModulesProxy},
 * so `instanceof` checks against spec classes work across bundles.
 */
export abstract class HybridObject {
  toString(): string {
    return `[HybridObject ${this.constructor.name}]`
  }

  equals(other: HybridObject): boolean {
    return this === other
  }

  /** Browser objects are released by the garbage collector. Subclasses release listeners and DOM resources here. */
  dispose(): void {}
}
