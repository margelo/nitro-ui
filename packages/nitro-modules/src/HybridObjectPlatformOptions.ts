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
   * The implementation's sub-namespace within the declaring spec's `cxxNamespace` in nitro.json.
   * Omit this or use an empty array to select that project's namespace.
   * @example ["internal"] // margelo::nitro::<project namespace>::internal
   */
  namespace?: string[]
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
   * The implementation's sub-package within the declaring spec's `androidNamespace` in nitro.json.
   * Omit this or use an empty array to select that project's package.
   * @example ["internal"] // com.margelo.nitro.<project package>.internal
   */
  package?: string[]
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
