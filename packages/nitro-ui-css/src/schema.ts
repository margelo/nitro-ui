import {
  COMPILED_STYLE,
  processColor,
  type BoxShadow,
  type ColorValue,
  type CompiledStyle,
  type CompiledStyleTarget,
  type CompiledTextStyleProps,
  type Corner,
  type CornerCurve,
  type DropShadow,
  type EdgeInsets,
  type EllipsizeMode,
  type FontAsset,
  type FontWeight,
  type ImageStyleProps,
  type LayoutLength,
  type LayoutStyleProps,
  type LinearGradientBackground,
  type SharedStyleProps,
  type StyleProps,
  type TextAlignment,
} from 'nitro-ui-renderer'
import type { NitroBreakpoints } from './index'
import { isSafeAreaValue, resolveSafeAreaValue, type SafeAreaValue } from './safeArea'

/** Breakpoint keys derived from {@linkcode NitroBreakpoints}, or `string` when not augmented. */
export type BreakpointKey = keyof NitroBreakpoints extends never
  ? string
  : Extract<keyof NitroBreakpoints, string>

/** A property value or a mobile-first breakpoint map (`{ sm: ..., md: ... }`). */
export type ResponsiveValue<Value> = Value | Partial<Record<BreakpointKey, Value>>

type AddSafeArea<Value> = LayoutLength extends Value ? Value | SafeAreaValue : Value

type MakeResponsive<Props> = {
  readonly [K in keyof Props]?: ResponsiveValue<Exclude<Props[K], undefined>>
}

/** Concrete layout properties without breakpoint maps or `safeArea` tokens (used by dynamic rules). */
export interface DynamicLayoutProperties {
  readonly position?: LayoutStyleProps['position']
  readonly top?: LayoutLength
  readonly right?: LayoutLength
  readonly bottom?: LayoutLength
  readonly left?: LayoutLength
  readonly flex?: number
  readonly flexDirection?: LayoutStyleProps['flexDirection']
  readonly flexWrap?: LayoutStyleProps['flexWrap']
  readonly gap?: LayoutLength
  readonly rowGap?: LayoutLength
  readonly columnGap?: LayoutLength
  readonly flexShrink?: number
  readonly flexGrow?: number
  readonly justifyContent?: LayoutStyleProps['justifyContent']
  readonly alignItems?: LayoutStyleProps['alignItems']
  readonly alignSelf?: LayoutStyleProps['alignSelf']
  readonly width?: LayoutLength
  readonly height?: LayoutLength
  readonly aspectRatio?: number
  readonly minWidth?: LayoutLength
  readonly maxWidth?: LayoutLength
  readonly minHeight?: LayoutLength
  readonly maxHeight?: LayoutLength
  readonly margin?: 'auto' | LayoutLength
  readonly marginHorizontal?: 'auto' | LayoutLength
  readonly marginVertical?: 'auto' | LayoutLength
  readonly marginTop?: 'auto' | LayoutLength
  readonly marginBottom?: 'auto' | LayoutLength
  readonly marginLeft?: 'auto' | LayoutLength
  readonly marginRight?: 'auto' | LayoutLength
  readonly padding?: LayoutLength
  readonly paddingTop?: LayoutLength
  readonly paddingBottom?: LayoutLength
  readonly paddingLeft?: LayoutLength
  readonly paddingRight?: LayoutLength
  readonly paddingHorizontal?: LayoutLength
  readonly paddingVertical?: LayoutLength
  readonly overflow?: LayoutStyleProps['overflow']
  readonly borderWidth?: number
}

/** Concrete shared visual properties without breakpoint maps (used by dynamic rules). */
export interface DynamicSharedVisualProperties {
  readonly opacity?: number
  /** CSS-aligned alias for NitroUI's `background` fill. */
  readonly backgroundColor?: ColorValue
  /** Background color or linear gradient (gradients require `<View>`). */
  readonly background?: ColorValue | LinearGradientBackground
  readonly borderColor?: ColorValue
  /** CSS-aligned alias for NitroUI's `cornerRadius`. */
  readonly borderRadius?: number
  readonly cornerRadius?: number
  readonly cornerCurve?: CornerCurve
  readonly maskedCorners?: Corner[]
  readonly translateX?: number
  readonly translateY?: number
  readonly translateZ?: number
  readonly scale?: number
  readonly scaleX?: number
  readonly scaleY?: number
  readonly rotate?: number
}

/** Concrete visual properties supported on `<View>` without breakpoint maps. */
export interface DynamicContainerOnlyProperties {
  readonly boxShadow?: readonly BoxShadow[]
  readonly androidBoxShadowRenderer?: 'renderEffect'
}

/** Concrete visual properties supported on `<Image>` without breakpoint maps. */
export interface DynamicImageOnlyProperties {
  readonly filter?: readonly { dropShadow: DropShadow }[]
  readonly tintColor?: ColorValue
}

/** Concrete typography properties supported on `<Text>` without breakpoint maps. */
export interface DynamicTextOnlyProperties {
  readonly color?: ColorValue
  readonly fontSize?: number
  readonly fontWeight?: FontWeight
  readonly font?: FontAsset
  readonly lineHeight?: number
  readonly textAlign?: TextAlignment
  readonly ellipsizeMode?: EllipsizeMode
  readonly numberOfLines?: number
}

/** Layout properties accepted in static and variant `defineStyles(...)` rules, supporting breakpoints and `safeArea`. */
export type LayoutProperties = {
  readonly [K in keyof DynamicLayoutProperties]?: ResponsiveValue<
    AddSafeArea<Exclude<DynamicLayoutProperties[K], undefined>>
  >
}

/** Shared visual style properties with CSS-aligned aliases (`backgroundColor`, `borderRadius`). */
export type SharedVisualProperties = MakeResponsive<DynamicSharedVisualProperties>

/** Visual properties supported on `<View>`. */
export type ContainerOnlyProperties = MakeResponsive<DynamicContainerOnlyProperties>

/** Visual properties supported on `<Image>`. */
export type ImageOnlyProperties = MakeResponsive<DynamicImageOnlyProperties>

/** Typography properties supported on `<Text>`. */
export type TextOnlyProperties = MakeResponsive<DynamicTextOnlyProperties>

/** Concrete style object returned by dynamic style functions (no breakpoint maps or `safeArea` tokens). */
export type DynamicStyleDeclaration =
  & DynamicLayoutProperties
  & DynamicSharedVisualProperties
  & DynamicContainerOnlyProperties
  & DynamicImageOnlyProperties
  & DynamicTextOnlyProperties

/** Unified style object accepted inside `defineStyles(...)` rules and variants. */
export type StyleDeclaration =
  & LayoutProperties
  & SharedVisualProperties
  & ContainerOnlyProperties
  & ImageOnlyProperties
  & TextOnlyProperties

export type TextPropertyKey = keyof TextOnlyProperties
export type ContainerPropertyKey = keyof ContainerOnlyProperties
export type ImagePropertyKey = keyof ImageOnlyProperties

export type StyleHasContainerOnly<Decl> =
  Extract<keyof Decl, ContainerPropertyKey> extends never
    ? Decl extends { readonly background?: infer Bg }
      ? Extract<NonNullable<Bg>, LinearGradientBackground> extends never
        ? false
        : true
      : false
    : true

export type StyleHasImageOnly<Decl> =
  Extract<keyof Decl, ImagePropertyKey> extends never ? false : true

export type StyleTargetKind<Decl> =
  StyleHasImageOnly<Decl> extends true
    ? StyleHasContainerOnly<Decl> extends true
      ? 'container' | 'image'
      : 'image'
    : StyleHasContainerOnly<Decl> extends true
      ? 'container'
      : 'shared'

export type StyleTargetBucket<Decl> =
  StyleHasImageOnly<Decl> extends true
    ? ImageStyleProps
    : StyleHasContainerOnly<Decl> extends true
      ? StyleProps
      : SharedStyleProps

export type StyleHasText<Decl> =
  Extract<keyof Decl, TextPropertyKey> extends never ? false : true

const LAYOUT_KEYS: ReadonlySet<string> = new Set<keyof LayoutStyleProps>([
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'flex',
  'flexDirection',
  'flexWrap',
  'gap',
  'rowGap',
  'columnGap',
  'flexShrink',
  'flexGrow',
  'justifyContent',
  'alignItems',
  'alignSelf',
  'width',
  'height',
  'aspectRatio',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'margin',
  'marginHorizontal',
  'marginVertical',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'padding',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingHorizontal',
  'paddingVertical',
  'overflow',
  'borderWidth',
])

const STYLE_KEYS: ReadonlySet<string> = new Set<string>([
  'opacity',
  'background',
  'backgroundColor',
  'borderColor',
  'borderRadius',
  'cornerRadius',
  'cornerCurve',
  'maskedCorners',
  'translateX',
  'translateY',
  'translateZ',
  'scale',
  'scaleX',
  'scaleY',
  'rotate',
  'boxShadow',
  'androidBoxShadowRenderer',
  'filter',
  'tintColor',
])

const TEXT_KEYS: ReadonlySet<string> = new Set<keyof CompiledTextStyleProps>([
  'color',
  'fontSize',
  'fontWeight',
  'font',
  'lineHeight',
  'textAlign',
  'ellipsizeMode',
  'numberOfLines',
])

const COLOR_STYLE_KEYS: ReadonlySet<string> = new Set<string>([
  'background',
  'backgroundColor',
  'borderColor',
  'tintColor',
  'color',
])

export interface ResolveRuntimeContext {
  readonly orderedBreakpoints: readonly string[]
  readonly activeBreakpointIndex: number
  readonly insets: EdgeInsets | undefined
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto: unknown = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Returns whether {@linkcode value} is a responsive breakpoint map (`{ sm: ..., md: ... }`)
 * rather than a concrete style object (`SafeAreaValue`, `LinearGradientBackground`, etc.).
 */
export function isBreakpointMap(value: unknown): value is Record<string, unknown> {
  if (!isPlainRecord(value)) return false
  if (isSafeAreaValue(value)) return false
  if (Reflect.get(value, 'type') === 'linear-gradient') return false
  return true
}

function resolveResponsive(value: unknown, context: ResolveRuntimeContext): unknown {
  if (!isBreakpointMap(value)) return value
  const ordered = context.orderedBreakpoints
  const activeIndex = context.activeBreakpointIndex
  if (ordered.length === 0 || activeIndex < 0) {
    if (__DEV__) {
      throw new Error(
        'Responsive breakpoint styles require `breakpoints` to be configured in defineThemes().',
      )
    }
    return undefined
  }
  let resolved: unknown = undefined
  for (const [index, bpName] of ordered.entries()) {
    if (index > activeIndex) break
    if (Object.prototype.hasOwnProperty.call(value, bpName)) {
      resolved = value[bpName]
    }
  }
  return resolved
}

/**
 * Validates a runtime value emitted inside a pre-split dynamic rule so compiled output matches
 * `compileDeclarations(..., allowReactive = false)` if an untyped caller passes a breakpoint map
 * or `safeArea` token.
 */
export function checkDynamicValue<T>(value: T, key: string): T | undefined {
  if (typeof value === 'object' && value !== null) {
    if (isSafeAreaValue(value)) {
      if (__DEV__) {
        throw new Error(
          `Dynamic style rule property "${key}" cannot return a safeArea token. Move safeArea values to a static or variant rule.`,
        )
      }
      return undefined
    }
    if (isBreakpointMap(value)) {
      if (__DEV__) {
        throw new Error(
          `Dynamic style rule property "${key}" cannot return a breakpoint map. Move responsive breakpoints to a static or variant rule.`,
        )
      }
      return undefined
    }
  }
  return value
}

export function packColorIfString(value: unknown): unknown {
  if (typeof value === 'string') {
    return processColor(value)
  }
  return value
}

export function packBackgroundValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return processColor(value)
  }
  if (isPlainRecord(value) && Reflect.get(value, 'type') === 'linear-gradient') {
    const colors = Reflect.get(value, 'colors')
    if (Array.isArray(colors)) {
      return {
        ...value,
        colors: colors.map((entry: unknown) => packColorIfString(entry)),
      }
    }
  }
  return value
}

export function packBoxShadows(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  return value.map((shadow: unknown) => {
    if (!isPlainRecord(shadow)) return shadow
    const color = Reflect.get(shadow, 'color')
    if (typeof color !== 'string') return shadow
    return { ...shadow, color: processColor(color) }
  })
}

export function packFilters(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  return value.map((item: unknown) => {
    if (!isPlainRecord(item)) return item
    const dropShadow = Reflect.get(item, 'dropShadow')
    if (!isPlainRecord(dropShadow)) return item
    const color = Reflect.get(dropShadow, 'color')
    if (typeof color !== 'string') return item
    return { ...item, dropShadow: { ...dropShadow, color: processColor(color) } }
  })
}

/** Inspects a raw style declaration to detect breakpoint-map and `safeArea` dependencies. */
export function scanDeclarationDeps(declaration: Record<string, unknown>): {
  readonly hasBreakpoint: boolean
  readonly hasSafeArea: boolean
} {
  let hasBreakpoint = false
  let hasSafeArea = false
  for (const key in declaration) {
    if (!Object.prototype.hasOwnProperty.call(declaration, key)) continue
    if (key === 'variants' || key === 'compoundVariants' || key === 'defaultVariants') continue
    const raw = declaration[key]
    if (raw === undefined) continue
    if (isSafeAreaValue(raw)) {
      hasSafeArea = true
    } else if (isBreakpointMap(raw)) {
      hasBreakpoint = true
      for (const bpKey in raw) {
        if (!Object.prototype.hasOwnProperty.call(raw, bpKey)) continue
        if (isSafeAreaValue(raw[bpKey])) {
          hasSafeArea = true
        }
      }
    }
  }
  return { hasBreakpoint: hasBreakpoint, hasSafeArea: hasSafeArea }
}

function assignPropertyIntoBuckets(
  key: string,
  rawValue: unknown,
  context: ResolveRuntimeContext,
  allowReactive: boolean,
  layout: Record<string, unknown>,
  style: Record<string, unknown>,
  text: Record<string, unknown>,
  flags: { hasLayout: boolean; hasStyle: boolean; hasText: boolean },
): void {
  if (rawValue === undefined) return
  if (!allowReactive) {
    if (isBreakpointMap(rawValue)) {
      if (__DEV__) {
        throw new Error(
          `Dynamic style rule property "${key}" cannot return a breakpoint map. Move responsive breakpoints to a static or variant rule.`,
        )
      }
      return
    }
    if (isSafeAreaValue(rawValue)) {
      if (__DEV__) {
        throw new Error(
          `Dynamic style rule property "${key}" cannot return a safeArea token. Move safeArea values to a static or variant rule.`,
        )
      }
      return
    }
  }
  let resolved = resolveResponsive(rawValue, context)
  if (resolved === undefined) return

  if (isSafeAreaValue(resolved)) {
    const insets = context.insets
    if (insets === undefined) {
      if (__DEV__) {
        throw new Error(
          'safeArea tokens require useStyles() to run inside a NitroUI root with safe area insets.',
        )
      }
      resolved = resolved.offset
    } else {
      resolved = resolveSafeAreaValue(resolved, insets)
    }
  }

  if (LAYOUT_KEYS.has(key)) {
    layout[key] = resolved
    flags.hasLayout = true
    return
  }

  if (STYLE_KEYS.has(key)) {
    let targetKey: string
    if (key === 'backgroundColor') {
      targetKey = 'background'
    } else if (key === 'borderRadius') {
      targetKey = 'cornerRadius'
    } else {
      targetKey = key
    }

    let packed: unknown = resolved
    if (targetKey === 'background') {
      packed = packBackgroundValue(resolved)
    } else if (key === 'boxShadow') {
      packed = packBoxShadows(resolved)
    } else if (key === 'filter') {
      packed = packFilters(resolved)
    } else if (COLOR_STYLE_KEYS.has(key)) {
      packed = packColorIfString(resolved)
    }

    style[targetKey] = packed
    flags.hasStyle = true
    return
  }

  if (TEXT_KEYS.has(key)) {
    if (key === 'color') {
      text[key] = packColorIfString(resolved)
    } else {
      text[key] = resolved
    }
    flags.hasText = true
    return
  }

  if (__DEV__) {
    throw new Error(`Unsupported style property "${key}" in defineStyles().`)
  }
}

/**
 * Compiles one or more layered raw style declarations (e.g. base + variants + compoundVariants)
 * into a frozen {@linkcode CompiledStyle} descriptor with pre-split buckets and packed colors.
 */
export function compileDeclarations(
  declarations: readonly Record<string, unknown>[],
  context: ResolveRuntimeContext,
  allowReactive = true,
): CompiledStyle<Record<string, unknown>, boolean, CompiledStyleTarget> {
  const layout: Record<string, unknown> = {}
  const style: Record<string, unknown> = {}
  const text: Record<string, unknown> = {}
  const flags = { hasLayout: false, hasStyle: false, hasText: false }

  for (const declaration of declarations) {
    for (const key in declaration) {
      if (!Object.prototype.hasOwnProperty.call(declaration, key)) continue
      if (key === 'variants' || key === 'compoundVariants' || key === 'defaultVariants') continue
      assignPropertyIntoBuckets(
        key,
        declaration[key],
        context,
        allowReactive,
        layout,
        style,
        text,
        flags,
      )
    }
  }

  let frozenLayout: Readonly<Record<string, unknown>> | undefined
  if (flags.hasLayout) {
    frozenLayout = Object.freeze(layout)
  }
  let frozenStyle: Readonly<Record<string, unknown>> | undefined
  if (flags.hasStyle) {
    frozenStyle = Object.freeze(style)
  }
  let frozenText: Readonly<Record<string, unknown>> | undefined
  if (flags.hasText) {
    frozenText = Object.freeze(text)
  }
  const descriptor: CompiledStyle<Record<string, unknown>, boolean, CompiledStyleTarget> = {
    [COMPILED_STYLE]: true,
    layout: frozenLayout,
    style: frozenStyle,
    text: frozenText,
  }
  return Object.freeze(descriptor)
}
