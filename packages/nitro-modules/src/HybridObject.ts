/**
 * Identifies the concrete Swift class implementing a HybridObject spec.
 */
export interface SwiftHybridObjectImplementation {
  /**
   * The Swift module containing the implementation class.
   * @example "NitroImage"
   */
  module: string
  /**
   * The concrete Swift class you wrote to implement this HybridObject spec.
   * @example "HybridImage"
   */
  className: string
}

/**
 * Identifies the concrete C++ class implementing a HybridObject spec.
 */
export interface CppHybridObjectImplementation {
  /**
   * The implementation's sub-namespace, relative to `margelo::nitro`, like `cxxNamespace` in nitro.json.
   * Nitro adds the `margelo::nitro` prefix. An empty array selects that base namespace.
   * @example ["image"] // margelo::nitro::image
   */
  namespace: string[]
  /**
   * The header declaring the implementation class, including angle brackets or quotes.
   * @example "<NitroImage/HybridImage.hpp>"
   */
  include: `<${string}>` | `"${string}"`
  /**
   * The concrete C++ class you wrote to implement this HybridObject spec.
   * @example "HybridImage"
   */
  className: string
}

/**
 * Identifies the concrete Kotlin class implementing a HybridObject spec.
 */
export interface KotlinHybridObjectImplementation {
  /**
   * The implementation's sub-package, relative to `com.margelo.nitro`, like `androidNamespace` in nitro.json.
   * Nitro adds the `com.margelo.nitro` prefix. An empty array selects that base package.
   * @example ["image"] // com.margelo.nitro.image
   */
  package: string[]
  /**
   * The concrete Kotlin class you wrote to implement this HybridObject spec.
   * @example "HybridImage"
   */
  className: string
}

interface HybridObjectImplementations {
  'c++': CppHybridObjectImplementation
  swift: SwiftHybridObjectImplementation
  kotlin: KotlinHybridObjectImplementation
}

/**
 * Selects a platform's language, implementation mode, and spec inheritance.
 *
 * @example
 * ```ts
 * @iOS({
 *   language: 'swift',
 *   implementation: { module: 'NitroImage', className: 'HybridImage' },
 * })
 * export declare class Image extends HybridObject {
 *   readonly width: number
 *   readonly height: number
 * }
 * ```
 */
export type HybridObjectPlatformOptions<
  Language extends keyof HybridObjectImplementations,
> = {
  [L in Language]: {
    /**
     * The native language used to implement this spec on the selected platform.
     * @example "swift"
     */
    language: L
  } & (
    | {
        /**
         * The native class implementing every instance of this spec.
         * @example { module: "NitroImage", className: "HybridImage" }
         */
        implementation: HybridObjectImplementations[L]
        /**
         * Cannot be combined with a concrete implementation.
         */
        allowMultipleImplementations?: never
        /**
         * Specs with a concrete implementation cannot be extended.
         * Omit this option or set it to false.
         */
        allowInheritance?: false
      }
    | {
        /**
         * Allows different native classes to implement this spec.
         * @example true
         */
        allowMultipleImplementations: true
        /**
         * Cannot be combined with allowMultipleImplementations.
         */
        implementation?: never
        /**
         * Allows other HybridObject specs to extend this spec on this platform.
         * Defaults to false.
         * @example true
         */
        allowInheritance?: boolean
      }
  )
}[Language]

/**
 * Represents a Nitro `HybridObject` which is implemented in a native language like
 * C++, Swift or Kotlin.
 * Every Nitro `HybridObject` has a C++ base, and can optionally be bridged down to Swift or Kotlin.
 *
 * `HybridObject`s use the Nitro Tunnel for efficient, low-overhead JS <-> Native communication.
 *
 * All `HybridObject`s are implemented using `NativeState`, and inherit their properties
 * and methods from their prototype, so the actual JS object is empty.
 *
 * @example
 * ```ts
 * // Image.nitro.d.ts
 * @iOS({ language: 'swift', allowMultipleImplementations: true })
 * export declare class Image extends HybridObject {
 *   readonly width: number
 *   readonly height: number
 *   toArrayBuffer(): ArrayBuffer
 *   saveToFile(path: string): Promise<void>
 * }
 * ```
 * Run Nitrogen to generate the adjacent `Image.nitro/` runtime directory,
 * then import both the class and its instance type from `./Image.nitro`.
 */
export declare abstract class HybridObject {
  protected constructor()

  /**
   * Holds a type-name describing the native `HybridObject` instance.
   *
   * This is the only property actually present on the actual JavaScript object,
   * because all other properties and methods are inherited from a shared Prototype.
   *
   * Nitro prototypes also have a `__type`.
   *
   * - For actual HybridObject instances, this is `HybridObject<...>`
   * - For prototypes this is `Prototype<...>`.
   *
   * @internal
   * @private
   * @note This value is available in debug only.
   */
  readonly __type?: string
  /**
   * The `HybridObject`'s name.
   */
  readonly name: string
  /**
   * Returns a string representation of the given `HybridObject`.
   *
   * Unless overridden by the `HybridObject`, this will return the name of the object.
   *
   * @example
   * ```ts
   * const hybridA = SomeModule.getExistingHybridInstance()
   * console.log(hybridA.toString()) // [HybridObject HybridA]
   * ```
   */
  toString(): string
  /**
   * Returns whether this `HybridObject` is the same object as {@linkcode other}.
   *
   * While two `HybridObject`s might not be equal when compared with `==`, they might still
   * hold the same underlying `HybridObject`, in which case {@linkcode equals | equals(other)}
   * will return `true`.
   *
   * @example
   * ```ts
   * const hybridA = SomeModule.getExistingHybridInstance()
   * const hybridB = SomeModule.getExistingHybridInstance()
   * console.log(hybridA.equals(hybridB)) // true
   * ```
   */
  equals(other: HybridObject): boolean
  /**
   * Disposes any resources this {@linkcode HybridObject} might hold natively,
   * and releases this {@linkcode HybridObject}'s `NativeState`.
   *
   * After calling {@linkcode dispose()}, this object can no longer be used.
   *
   * Eagerly disposing a {@linkcode HybridObject} could be beneficial for a queue-/handler-architecture
   * where a bunch of Hybrid Objects are allocated, and later deallocated once a callback (e.g. a render function)
   * completes.
   *
   * @note It is **NOT** required to call {@linkcode dispose()} manually, as the JavaScript
   * Garbage Collector automatically disposes and releases any resources when needed.
   * It is purely optional to eagerly-, and manually-, call {@linkcode dispose()} here - **use with caution!**
   */
  dispose(): void
}
