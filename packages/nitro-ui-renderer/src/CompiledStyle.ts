import type { ColorValue } from './ColorValue'
import type { EllipsizeMode, FontWeight, TextAlignment } from './specs/Label.nitro'
import type { FontAsset } from './types/FontAsset'
import type { LayoutStyleProps } from './types/LayoutStyleProps'

/** Brand symbol identifying a pre-split compiled style descriptor. */
export const COMPILED_STYLE = Symbol('nitro.style')

/** View capability category used to keep container-only and image-only compiled styles type-safe. */
export type CompiledStyleTarget = 'shared' | 'container' | 'image'

/** Typography properties carried inside a compiled style descriptor for Text views. */
export interface CompiledTextStyleProps {
  readonly color?: ColorValue
  readonly fontSize?: number
  readonly fontWeight?: FontWeight
  readonly font?: FontAsset
  readonly lineHeight?: number
  readonly textAlign?: TextAlignment
  readonly ellipsizeMode?: EllipsizeMode
  readonly numberOfLines?: number
}

/**
 * A pre-split style descriptor carrying separate `layout`, `style`, and optional `text` buckets.
 * Produced by `nitro-ui-css` at build time or lazily at runtime.
 */
export interface CompiledStyle<
  Style extends object = object,
  HasText extends boolean = boolean,
  Target extends CompiledStyleTarget = CompiledStyleTarget,
> {
  readonly [COMPILED_STYLE]: true
  /** @internal Type-level capability tag; omitted at runtime. */
  readonly __target?: Target
  readonly layout?: Readonly<LayoutStyleProps>
  readonly style?: Readonly<Style>
  readonly text?: HasText extends true ? Readonly<CompiledTextStyleProps> : never
}

/** A single style entry accepted by NitroUI components. */
export type StylePropValue<
  Style extends object,
  AllowText extends boolean = false,
  AllowedTargets extends CompiledStyleTarget = 'shared',
> =
  | Style
  | CompiledStyle<Style, AllowText extends true ? boolean : false, AllowedTargets>
  | false
  | null
  | undefined

/**
 * Value accepted by the `style` prop on NitroUI components:
 * a raw style object, a {@linkcode CompiledStyle}, or a nested array with optional falsy entries.
 */
export type StyleProp<
  Style extends object,
  AllowText extends boolean = false,
  AllowedTargets extends CompiledStyleTarget = 'shared',
> =
  | StylePropValue<Style, AllowText, AllowedTargets>
  | readonly StyleProp<Style, AllowText, AllowedTargets>[]

/** Flattened buckets extracted from a `style` prop. */
export interface ResolvedStyleBuckets {
  readonly layout: LayoutStyleProps | undefined
  readonly style: Record<string, unknown> | undefined
  readonly text: CompiledTextStyleProps | undefined
}

export const TEXT_STYLE_KEYS: readonly (keyof CompiledTextStyleProps)[] = [
  'color',
  'fontSize',
  'fontWeight',
  'font',
  'lineHeight',
  'textAlign',
  'ellipsizeMode',
  'numberOfLines',
]

const emptyBuckets: ResolvedStyleBuckets = {
  layout: undefined,
  style: undefined,
  text: undefined,
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Returns whether {@linkcode value} is a branded {@linkcode CompiledStyle} descriptor. */
export function isCompiledStyle(
  value: unknown,
): value is CompiledStyle<Record<string, unknown>, boolean> {
  return isObjectRecord(value) && COMPILED_STYLE in value && Reflect.get(value, COMPILED_STYLE) === true
}

/** Returns whether {@linkcode value} needs compiled-style or array flattening. */
export function isCompiledOrArrayStyle(value: unknown): boolean {
  if (value === undefined || value === null || value === false) return false
  if (Array.isArray(value)) return true
  return isCompiledStyle(value)
}

/** Returns whether {@linkcode value} is a {@linkcode CompiledStyle} or an array containing one. */
export function containsCompiledStyle(value: unknown): boolean {
  if (value === undefined || value === null || value === false) return false
  if (Array.isArray(value)) {
    for (const item of value) {
      if (containsCompiledStyle(item)) return true
    }
    return false
  }
  return isCompiledStyle(value)
}

function isStylePropArray<Style extends object>(
  value:
    | Style
    | CompiledStyle<Style, boolean, CompiledStyleTarget>
    | readonly StyleProp<Style, boolean, CompiledStyleTarget>[],
): value is readonly StyleProp<Style, boolean, CompiledStyleTarget>[] {
  return Array.isArray(value)
}

function isCompiledStyleEntry<Style extends object>(
  value: Style | CompiledStyle<Style, boolean, CompiledStyleTarget>,
): value is CompiledStyle<Style, boolean, CompiledStyleTarget> {
  return COMPILED_STYLE in value && Reflect.get(value, COMPILED_STYLE) === true
}

function collectVisualStyleEntries<Style extends object>(
  value: StyleProp<Style, boolean, CompiledStyleTarget> | undefined,
  entries: Partial<Style>[],
): void {
  if (value === undefined || value === null || value === false) return
  if (isStylePropArray(value)) {
    for (const item of value) {
      collectVisualStyleEntries(item, entries)
    }
    return
  }
  if (isCompiledStyleEntry(value)) {
    if (value.style !== undefined) {
      entries.push(value.style)
    }
    return
  }
  entries.push(value)
}

/** Resolves a typed visual `style` prop (raw object, {@linkcode CompiledStyle}, or nested array). */
export function resolveVisualStyleProp<Style extends object>(
  value: StyleProp<Style, boolean, CompiledStyleTarget> | undefined,
): Partial<Style> | undefined {
  if (value === undefined || value === null || value === false) {
    return undefined
  }
  if (!isStylePropArray(value)) {
    if (isCompiledStyleEntry(value)) {
      return value.style
    }
    return value
  }
  const entries: Partial<Style>[] = []
  collectVisualStyleEntries(value, entries)
  if (entries.length === 0) {
    return undefined
  }
  if (entries.length === 1) {
    return entries[0]
  }
  let merged: Partial<Style> = {}
  for (const entry of entries) {
    merged = { ...merged, ...entry }
  }
  return merged
}

function collectStyleEntries(value: unknown, entries: unknown[]): void {
  if (value === undefined || value === null || value === false) return
  if (Array.isArray(value)) {
    for (const item of value) {
      collectStyleEntries(item, entries)
    }
    return
  }
  entries.push(value)
}

/** Resolves a raw style object, {@linkcode CompiledStyle}, or nested style array into buckets. */
export function resolveStyleProp(value: unknown): ResolvedStyleBuckets {
  if (value === undefined || value === null || value === false) {
    return emptyBuckets
  }
  if (!Array.isArray(value)) {
    if (isCompiledStyle(value)) {
      let styleBucket: Record<string, unknown> | undefined
      if (isObjectRecord(value.style)) {
        styleBucket = value.style
      }
      return {
        layout: value.layout,
        style: styleBucket,
        text: value.text,
      }
    }
    if (isObjectRecord(value)) {
      return {
        layout: undefined,
        style: value,
        text: undefined,
      }
    }
    return emptyBuckets
  }

  const entries: unknown[] = []
  collectStyleEntries(value, entries)
  if (entries.length === 0) {
    return emptyBuckets
  }
  if (entries.length === 1) {
    return resolveStyleProp(entries[0])
  }

  let layout: LayoutStyleProps | undefined
  let style: Record<string, unknown> | undefined
  let text: CompiledTextStyleProps | undefined

  for (const entry of entries) {
    if (isCompiledStyle(entry)) {
      if (entry.layout !== undefined) {
        if (layout === undefined) {
          layout = { ...entry.layout }
        } else {
          layout = { ...layout, ...entry.layout }
        }
      }
      if (isObjectRecord(entry.style)) {
        if (style === undefined) {
          style = { ...entry.style }
        } else {
          style = { ...style, ...entry.style }
        }
      }
      if (entry.text !== undefined) {
        if (text === undefined) {
          text = { ...entry.text }
        } else {
          text = { ...text, ...entry.text }
        }
      }
    } else if (isObjectRecord(entry)) {
      if (style === undefined) {
        style = { ...entry }
      } else {
        style = { ...style, ...entry }
      }
    }
  }

  return {
    layout: layout,
    style: style,
    text: text,
  }
}

/** Merges compiled layout props with an explicit `layout` prop; explicit props win. */
export function mergeLayoutProps(
  styleLayout: LayoutStyleProps | undefined,
  propLayout: unknown,
): LayoutStyleProps | Record<string, unknown> | undefined {
  let explicitLayout: Record<string, unknown> | undefined
  if (isObjectRecord(propLayout)) {
    explicitLayout = propLayout
  }
  if (styleLayout === undefined) return explicitLayout
  if (explicitLayout === undefined) return styleLayout
  return { ...styleLayout, ...explicitLayout }
}

/** Extracts the `layout` bucket from a compiled or array `style` prop without altering raw styles. */
export function extractCompiledLayout(style: unknown): LayoutStyleProps | undefined {
  if (!isCompiledOrArrayStyle(style)) return undefined
  return resolveStyleProp(style).layout
}
