import { useSyncExternalStore } from 'react'
import {
  COMPILED_STYLE,
  useOptionalBreakpoint,
  useOptionalSafeAreaInsets,
  type Breakpoints,
  type CompiledStyle,
  type CompiledStyleTarget,
  type EdgeInsets,
  type ImageStyleProps,
  type LinearGradientBackground,
  type SharedStyleProps,
  type StyleProps,
} from 'nitro-ui-renderer'
import type { NitroBreakpoints, NitroTheme } from './index'
import type { SafeAreaValue } from './safeArea'
import {
  compileDeclarations,
  scanDeclarationDeps,
  type BreakpointKey,
  type DynamicStyleDeclaration,
  type ResolveRuntimeContext,
  type StyleDeclaration,
  type StyleHasText,
  type StyleTargetBucket,
  type StyleTargetKind,
} from './schema'
import { getRegisteredThemeStore, useThemeOverride, type RegisteredThemeStore } from './themes'

/** Dependency bitmask stamped on a stylesheet (at runtime in Phase 2 or by the bundler plugin in Phase 3). */
export const enum StyleDep {
  None = 0,
  Theme = 1,
  Breakpoint = 2,
  SafeArea = 4,
}

/** Variant group definitions inside a rule (`variants: { intent: { surface: ..., accent: ... } }`). */
export type VariantGroups = Readonly<Record<string, Readonly<Record<string, StyleDeclaration>>>>

type VariantOptionValue<Group> =
  keyof Group extends 'true' | 'false'
    ? boolean
    : keyof Group extends 'true'
      ? boolean
      : keyof Group extends 'false'
        ? boolean
        : Extract<keyof Group, string>

/** Pure variant selection passed to a compiled variant rule (`s.card({ intent: 'accent' })`). */
export type VariantSelection<V extends VariantGroups> = {
  readonly [GroupName in keyof V]?: VariantOptionValue<V[GroupName]>
}

/** Compound variant entry matching multiple variant selections at once. */
export type CompoundVariant<V extends VariantGroups> = {
  readonly [GroupName in keyof V]?:
    | VariantOptionValue<V[GroupName]>
    | readonly VariantOptionValue<V[GroupName]>[]
} & {
  readonly style: StyleDeclaration
}

/** Style rule declaring pure variants and optional compound/default variants. */
export type VariantStyleRule<V extends VariantGroups = VariantGroups> = StyleDeclaration & {
  readonly variants: V
  readonly compoundVariants?: readonly CompoundVariant<V>[]
  readonly defaultVariants?: VariantSelection<V>
}

/**
 * Explicit dynamic style function accepting runtime arguments.
 * Dynamic rules return concrete scalar values only; breakpoint maps and `safeArea` tokens
 * belong in static or variant rules.
 */
export type DynamicStyleRule = (...args: never[]) => DynamicStyleDeclaration

/** Any single rule allowed inside `defineStyles(...)`. */
export type StyleRuleDefinition =
  | StyleDeclaration
  | VariantStyleRule
  | DynamicStyleRule

/** Map of named style rules accepted by `defineStyles(...)`. */
export type StyleRulesInput = Readonly<Record<string, StyleRuleDefinition>>

type UnionToIntersection<U> =
  (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never

type VariantStyleDeclarations<V extends VariantGroups> = {
  [GroupName in keyof V]: V[GroupName][keyof V[GroupName]]
}[keyof V]

type CompoundStyleDeclarations<Rule> =
  Rule extends { readonly compoundVariants?: readonly (infer C)[] }
    ? C extends { readonly style: infer S }
      ? S
      : never
    : never

type BucketForTarget<Target> =
  'image' extends Target
    ? ImageStyleProps
    : 'container' extends Target
      ? StyleProps
      : SharedStyleProps

type RuleAllDeclarations<Rule> =
  Rule extends { readonly variants: infer V extends VariantGroups }
    ? Omit<Rule, 'variants' | 'compoundVariants' | 'defaultVariants'>
      | VariantStyleDeclarations<V>
      | CompoundStyleDeclarations<Rule>
    : Rule

type RuleTargetKind<Rule> =
  StyleTargetKind<UnionToIntersection<RuleAllDeclarations<Rule>>>

type RuleTargetBucket<Rule> = BucketForTarget<RuleTargetKind<Rule>>

type ValidateResponsiveProperty<Value> =
  keyof NitroBreakpoints extends never
    ? Value
    : Value extends SafeAreaValue | LinearGradientBackground | readonly unknown[]
      ? Value
      : Value extends Readonly<Record<string, unknown>>
        ? { readonly [K in keyof Value]: K extends BreakpointKey ? Value[K] : never }
        : Value

type ValidateDeclaration<Decl> = {
  readonly [K in keyof Decl]: K extends keyof StyleDeclaration
    ? ValidateResponsiveProperty<Decl[K]>
    : never
}

type ValidateVariantRule<Rule> = {
  readonly [K in keyof Rule]: K extends 'variants'
    ? {
        readonly [Group in keyof Rule[K]]: {
          readonly [Option in keyof Rule[K][Group]]: ValidateDeclaration<Rule[K][Group][Option]>
        }
      }
    : K extends 'compoundVariants'
      ? Rule[K] extends readonly (infer Entry)[]
        ? readonly ({
            readonly [CK in keyof Entry]: CK extends 'style'
              ? ValidateDeclaration<Entry[CK]>
              : Entry[CK]
          })[]
        : Rule[K]
      : K extends 'defaultVariants'
        ? Rule[K]
        : K extends keyof StyleDeclaration
          ? ValidateResponsiveProperty<Rule[K]>
          : never
}

type ValidateDynamicProperty<Value> =
  Value extends SafeAreaValue
    ? never
    : Value extends LinearGradientBackground | readonly unknown[]
      ? Value
      : Value extends Readonly<Record<string, unknown>>
        ? never
        : Value

type ValidateDynamicDeclaration<Decl> = {
  readonly [K in keyof Decl]: K extends keyof DynamicStyleDeclaration
    ? ValidateDynamicProperty<Decl[K]>
    : never
}

type ValidateRule<Rule> =
  Rule extends (...args: infer Args) => infer Return
    ? (...args: Args) => ValidateDynamicDeclaration<Return>
    : Rule extends { readonly variants: VariantGroups }
      ? ValidateVariantRule<Rule>
      : ValidateDeclaration<Rule>

type ValidateRules<Rules> = {
  readonly [K in keyof Rules]: ValidateRule<Rules[K]>
}

type RuleHasText<Rule> =
  true extends StyleHasText<RuleAllDeclarations<Rule>> ? true : false

/** Compiled return type for a single rule inside `useStyles(styles)`. */
export type CompiledRule<Rule> =
  Rule extends (...args: infer Args) => infer Return
    ? Return extends DynamicStyleDeclaration
      ? (...args: Args) => CompiledStyle<
          StyleTargetBucket<Return>,
          StyleHasText<Return>,
          StyleTargetKind<Return>
        >
      : never
    : Rule extends { readonly variants: infer V extends VariantGroups }
      ? (selection?: VariantSelection<V>) => CompiledStyle<
          RuleTargetBucket<Rule>,
          RuleHasText<Rule>,
          RuleTargetKind<Rule>
        >
      : CompiledStyle<RuleTargetBucket<Rule>, RuleHasText<Rule>, RuleTargetKind<Rule>>

/** Compiled stylesheet returned by {@linkcode useStyles}. */
export type CompiledStyleSheet<Rules extends StyleRulesInput> = {
  readonly [Key in keyof Rules]: CompiledRule<Rules[Key]>
}

type CompiledRuleRuntimeValue =
  | CompiledStyle<object, boolean, CompiledStyleTarget>
  | ((...args: never[]) => CompiledStyle<object, boolean, CompiledStyleTarget>)

type RawVariantRuleRuntime = Record<string, unknown> & {
  readonly variants: Record<string, Record<string, Record<string, unknown>>>
  readonly compoundVariants?: readonly Record<string, unknown>[]
  readonly defaultVariants?: Record<string, unknown>
}

/** Opaque stylesheet handle returned by {@linkcode defineStyles} and consumed by {@linkcode useStyles}. */
export interface StyleSheet<Rules extends StyleRulesInput> {
  readonly __deps: number
  /** @internal */
  readonly __source: Rules | ((theme: NitroTheme) => Rules)
  /** @internal */
  readonly __static?: CompiledStyleSheet<Rules>
}

interface InternalStyleSheet<Rules extends StyleRulesInput> extends StyleSheet<Rules> {
  __deps: number
  readonly __precomputedDeps: number | undefined
  readonly __depsByTheme: Map<string, number>
  __cacheKey: string | undefined
  __cachedSheet: CompiledStyleSheet<Rules> | undefined
  readonly __cache: Map<string, CompiledStyleSheet<Rules>>
}

const STATIC_CONTEXT: ResolveRuntimeContext = {
  orderedBreakpoints: [],
  activeBreakpointIndex: -1,
  insets: undefined,
}

const EMPTY_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 }
const MAX_STYLESHEET_CACHE_ENTRIES = 16
const NOOP_UNSUBSCRIBE = () => {}
const NOOP_SUBSCRIBE = () => NOOP_UNSUBSCRIBE
const GET_EMPTY_STRING = () => ''
const PRECOMPILED_DYNAMIC = Symbol('nitro.dynamicStyle')

function isCompiledDescriptor(
  value: unknown,
): value is CompiledStyle<object, boolean, CompiledStyleTarget> {
  return isRecord(value) && COMPILED_STYLE in value && Reflect.get(value, COMPILED_STYLE) === true
}

function isPrecompiledDynamicRule(
  value: unknown,
): value is (...args: never[]) => CompiledStyle<object, boolean, CompiledStyleTarget> {
  return (
    typeof value === 'function' &&
    PRECOMPILED_DYNAMIC in value &&
    Reflect.get(value, PRECOMPILED_DYNAMIC) === true
  )
}

/** @internal Marks a compiler-emitted dynamic rule that already returns pre-split descriptors. */
export function markPrecompiledDynamicRule<Fn extends (...args: never[]) => unknown>(fn: Fn): Fn {
  Object.defineProperty(fn, PRECOMPILED_DYNAMIC, { value: true })
  return fn
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isVariantRuleRuntime(value: unknown): value is RawVariantRuleRuntime {
  return isRecord(value) && isRecord(value.variants)
}

function scanRuleDeps(rule: unknown): number {
  if (typeof rule === 'function') {
    return StyleDep.None
  }
  if (isCompiledDescriptor(rule)) {
    return StyleDep.None
  }
  if (!isRecord(rule)) return StyleDep.None
  let deps = StyleDep.None
  const base = scanDeclarationDeps(rule)
  if (base.hasBreakpoint) deps |= StyleDep.Breakpoint
  if (base.hasSafeArea) deps |= StyleDep.SafeArea

  if (isVariantRuleRuntime(rule)) {
    for (const groupName in rule.variants) {
      if (!Object.prototype.hasOwnProperty.call(rule.variants, groupName)) continue
      const group = rule.variants[groupName]
      if (!isRecord(group)) continue
      for (const optionName in group) {
        if (!Object.prototype.hasOwnProperty.call(group, optionName)) continue
        const optionStyle = group[optionName]
        if (!isRecord(optionStyle)) continue
        const found = scanDeclarationDeps(optionStyle)
        if (found.hasBreakpoint) deps |= StyleDep.Breakpoint
        if (found.hasSafeArea) deps |= StyleDep.SafeArea
      }
    }
    if (Array.isArray(rule.compoundVariants)) {
      for (const compound of rule.compoundVariants) {
        if (!isRecord(compound) || !isRecord(compound.style)) continue
        const found = scanDeclarationDeps(compound.style)
        if (found.hasBreakpoint) deps |= StyleDep.Breakpoint
        if (found.hasSafeArea) deps |= StyleDep.SafeArea
      }
    }
  }
  return deps
}

function scanRulesMapDeps(rules: Record<string, unknown>): number {
  let deps = StyleDep.None
  for (const key in rules) {
    if (!Object.prototype.hasOwnProperty.call(rules, key)) continue
    deps |= scanRuleDeps(rules[key])
  }
  return deps
}

function normalizeVariantKey(value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'string') return value
  return String(value)
}

function matchesCompoundCondition(expected: unknown, actual: string | undefined): boolean {
  if (actual === undefined) return false
  if (Array.isArray(expected)) {
    for (const candidate of expected) {
      if (normalizeVariantKey(candidate) === actual) return true
    }
    return false
  }
  return normalizeVariantKey(expected) === actual
}

function compileVariantRule(
  rule: RawVariantRuleRuntime,
  context: ResolveRuntimeContext,
): (selection?: unknown) => CompiledStyle<Record<string, unknown>, boolean> {
  const groupNames: string[] = []
  for (const groupName in rule.variants) {
    if (Object.prototype.hasOwnProperty.call(rule.variants, groupName)) {
      groupNames.push(groupName)
    }
  }
  const variantCache = new Map<string, CompiledStyle<Record<string, unknown>, boolean>>()

  return (selection?: unknown): CompiledStyle<Record<string, unknown>, boolean> => {
    let selectedRecord: Record<string, unknown> | undefined
    if (isRecord(selection)) {
      selectedRecord = selection
    }
    const defaults = rule.defaultVariants
    const resolvedKeys: Record<string, string | undefined> = {}
    let cacheKey = ''

    for (const groupName of groupNames) {
      let rawChoice: unknown
      if (selectedRecord !== undefined && selectedRecord[groupName] !== undefined) {
        rawChoice = selectedRecord[groupName]
      } else {
        rawChoice = defaults?.[groupName]
      }
      const normalized = normalizeVariantKey(rawChoice)
      resolvedKeys[groupName] = normalized
      if (normalized === undefined) {
        cacheKey += '-;'
      } else {
        cacheKey += `${normalized.length}:${normalized};`
      }
    }

    const cached = variantCache.get(cacheKey)
    if (cached !== undefined) return cached

    const layers: Record<string, unknown>[] = [rule]
    for (const groupName of groupNames) {
      const choice = resolvedKeys[groupName]
      if (choice === undefined) continue
      const group = rule.variants[groupName]
      if (!isRecord(group)) continue
      const variantStyle = group[choice]
      if (isRecord(variantStyle)) {
        layers.push(variantStyle)
      }
    }

    if (Array.isArray(rule.compoundVariants)) {
      for (const compound of rule.compoundVariants) {
        if (!isRecord(compound) || !isRecord(compound.style)) continue
        let matched = true
        for (const condKey in compound) {
          if (!Object.prototype.hasOwnProperty.call(compound, condKey)) continue
          if (condKey === 'style') continue
          if (!matchesCompoundCondition(compound[condKey], resolvedKeys[condKey])) {
            matched = false
            break
          }
        }
        if (matched) {
          layers.push(compound.style)
        }
      }
    }

    const compiled = compileDeclarations(layers, context)
    variantCache.set(cacheKey, compiled)
    return compiled
  }
}

function compileSingleRule(
  rule: unknown,
  context: ResolveRuntimeContext,
): CompiledRuleRuntimeValue {
  if (typeof rule === 'function') {
    if (isPrecompiledDynamicRule(rule)) {
      return rule
    }
    return (...args: unknown[]) => {
      const result: unknown = Reflect.apply(rule, undefined, args)
      if (isCompiledDescriptor(result)) {
        return result
      }
      if (!isRecord(result)) {
        return compileDeclarations([], context, false)
      }
      return compileDeclarations([result], context, false)
    }
  }
  if (isCompiledDescriptor(rule)) {
    return rule
  }
  if (isVariantRuleRuntime(rule)) {
    return compileVariantRule(rule, context)
  }
  if (isRecord(rule)) {
    return compileDeclarations([rule], context)
  }
  return compileDeclarations([], context)
}

// TypeScript cannot evaluate a generic mapped conditional type (`CompiledStyleSheet<Rules>`)
// when constructing entries dynamically by key; each compiled entry matches `CompiledRule<Rules[K]>`.
function compileRulesMap<Rules extends StyleRulesInput>(
  rules: Rules,
  context: ResolveRuntimeContext,
): CompiledStyleSheet<Rules>
function compileRulesMap(
  rules: Record<string, unknown>,
  context: ResolveRuntimeContext,
): Readonly<Record<string, CompiledRuleRuntimeValue>> {
  const compiled: Record<string, CompiledRuleRuntimeValue> = {}
  for (const key in rules) {
    if (!Object.prototype.hasOwnProperty.call(rules, key)) continue
    compiled[key] = compileSingleRule(rules[key], context)
  }
  return Object.freeze(compiled)
}

function isInternalStyleSheet<Rules extends StyleRulesInput>(
  sheet: StyleSheet<Rules>,
): sheet is InternalStyleSheet<Rules> {
  return '__cache' in sheet
}

/**
 * Declares a static or theme-driven stylesheet for NitroUI components.
 * Rules support unified layout/visual/typography properties, CSS-aligned names (`backgroundColor`,
 * `borderRadius`), breakpoint maps, `safeArea` tokens, pure variants, and dynamic style functions.
 */
export function defineStyles<const Rules extends StyleRulesInput>(
  source: (Rules & ValidateRules<Rules>) | ((theme: NitroTheme) => Rules & ValidateRules<Rules>),
  precomputedDeps?: number,
): StyleSheet<Rules> {
  if (typeof source === 'function') {
    let initialDeps: number
    let stampedDeps: number | undefined
    if (precomputedDeps !== undefined) {
      initialDeps = precomputedDeps | StyleDep.Theme
      stampedDeps = initialDeps
    } else {
      initialDeps = StyleDep.Theme
      stampedDeps = undefined
    }
    const sheet: InternalStyleSheet<Rules> = {
      __deps: initialDeps,
      __source: source,
      __precomputedDeps: stampedDeps,
      __depsByTheme: new Map(),
      __cacheKey: undefined,
      __cachedSheet: undefined,
      __cache: new Map(),
    }
    return sheet
  }

  let detectedDeps: number
  if (precomputedDeps !== undefined) {
    detectedDeps = precomputedDeps
  } else {
    detectedDeps = scanRulesMapDeps(source)
  }
  let staticCompiled: CompiledStyleSheet<Rules> | undefined
  if (detectedDeps === StyleDep.None) {
    staticCompiled = compileRulesMap<Rules>(source, STATIC_CONTEXT)
  }
  const sheet: InternalStyleSheet<Rules> = {
    __deps: detectedDeps,
    __source: source,
    __static: staticCompiled,
    __precomputedDeps: detectedDeps,
    __depsByTheme: new Map(),
    __cacheKey: undefined,
    __cachedSheet: staticCompiled,
    __cache: new Map(),
  }
  return sheet
}

function requireThemeStore(): RegisteredThemeStore {
  const store = getRegisteredThemeStore()
  if (store === undefined) {
    throw new Error('defineStyles((theme) => ...) requires defineThemes() to be called first.')
  }
  return store
}

// `NitroTheme` is an open module-augmentation interface populated by the app's `defineThemes()` call.
function resolveThemeFromStore(store: RegisteredThemeStore, themeName: string): NitroTheme
function resolveThemeFromStore(store: RegisteredThemeStore, themeName: string): object {
  return store.getThemeByName(themeName)
}

/**
 * Resolves a {@linkcode StyleSheet} into compiled descriptors for the active theme, breakpoint,
 * and safe-area insets.
 *
 * All underlying hooks run unconditionally with no-op subscriptions for unused signals so
 * Fast Refresh edits and conditional stylesheet selection keep a stable React hook order.
 * Static stylesheets skip native subscriptions and return their frozen descriptor map directly.
 */
type RulesOfStyleSheet<Sheet> = Sheet extends StyleSheet<infer Rules> ? Rules : never

export function useStyles<
  Sheet extends StyleSheet<RulesOfStyleSheet<Sheet>>,
>(
  sheet: Sheet,
): CompiledStyleSheet<RulesOfStyleSheet<Sheet>> {
  'use no memo'
  return useStylesForRules<RulesOfStyleSheet<Sheet>>(sheet)
}

function useStylesForRules<Rules extends StyleRulesInput>(
  sheet: StyleSheet<Rules>,
): CompiledStyleSheet<Rules> {
  'use no memo'

  const isStatic = sheet.__deps === StyleDep.None && sheet.__static !== undefined
  let internal: InternalStyleSheet<Rules> | undefined
  if (isInternalStyleSheet(sheet)) {
    internal = sheet
  }
  const source = sheet.__source
  const usesTheme = !isStatic && (typeof source === 'function' || (sheet.__deps & StyleDep.Theme) !== 0)
  let themeStore: RegisteredThemeStore | undefined
  if (usesTheme) {
    themeStore = requireThemeStore()
  } else if (!isStatic) {
    themeStore = getRegisteredThemeStore()
  }

  // 1. Theme subscription (no-op for static / non-themed stylesheets).
  const override = useThemeOverride()
  let themeSubscribe: (onChange: () => void) => () => void = NOOP_SUBSCRIBE
  let getThemeSnapshot: () => string = GET_EMPTY_STRING
  if (usesTheme && themeStore !== undefined) {
    const activeStore = themeStore
    themeSubscribe = activeStore.subscribe
    getThemeSnapshot = () => activeStore.getActiveThemeName(override)
  }
  const activeThemeName = useSyncExternalStore(themeSubscribe, getThemeSnapshot)

  // 2. Resolve dependency mask for the active theme (re-evaluated per theme unless compiler-stamped).
  let rawRules: Rules | undefined
  const storeId = themeStore?.id ?? 0
  let deps = sheet.__deps
  if (!isStatic && internal !== undefined) {
    if (internal.__precomputedDeps !== undefined) {
      deps = internal.__precomputedDeps
    } else if (typeof source === 'function' && themeStore !== undefined) {
      const themeDepsKey = `${storeId}|${activeThemeName}`
      const cachedDeps = internal.__depsByTheme.get(themeDepsKey)
      if (cachedDeps !== undefined) {
        deps = cachedDeps
      } else {
        const theme = resolveThemeFromStore(themeStore, activeThemeName)
        rawRules = source(theme)
        deps = StyleDep.Theme | scanRulesMapDeps(rawRules)
        internal.__depsByTheme.set(themeDepsKey, deps)
        internal.__deps |= deps
      }
    } else if (typeof source !== 'function') {
      deps = scanRulesMapDeps(source)
    }
  }

  // 3. Breakpoint subscription (no-op when unused; does not require a Window when inactive).
  let activeBreakpoints: Breakpoints | undefined
  if (!isStatic && (deps & StyleDep.Breakpoint) !== 0) {
    const breakpoints = themeStore?.breakpoints
    if (breakpoints === undefined) {
      throw new Error(
        'Stylesheets using breakpoint maps require `breakpoints` in defineThemes().',
      )
    }
    activeBreakpoints = breakpoints
  }
  const activeBreakpointName = useOptionalBreakpoint(activeBreakpoints) ?? ''

  // 4. Safe-area subscription (no-op when unused; does not require a ViewController when inactive).
  const needsSafeArea = !isStatic && (deps & StyleDep.SafeArea) !== 0
  const insets = useOptionalSafeAreaInsets(needsSafeArea)

  if (isStatic && sheet.__static !== undefined) {
    return sheet.__static
  }

  let orderedBreakpoints: readonly string[] = []
  let activeBreakpointIndex = -1
  if (activeBreakpoints !== undefined) {
    orderedBreakpoints = themeStore?.orderedBreakpoints ?? []
    activeBreakpointIndex = orderedBreakpoints.indexOf(activeBreakpointName)
  }

  const resolvedInsets = insets ?? EMPTY_INSETS
  const cacheKey = `${storeId}|${activeThemeName}|${activeBreakpointName}|${resolvedInsets.top},${resolvedInsets.right},${resolvedInsets.bottom},${resolvedInsets.left}`

  if (internal !== undefined) {
    if (internal.__cacheKey === cacheKey && internal.__cachedSheet !== undefined) {
      return internal.__cachedSheet
    }
    const existing = internal.__cache.get(cacheKey)
    if (existing !== undefined) {
      internal.__cacheKey = cacheKey
      internal.__cachedSheet = existing
      return existing
    }
  }

  if (rawRules === undefined) {
    if (typeof source === 'function' && themeStore !== undefined) {
      const theme = resolveThemeFromStore(themeStore, activeThemeName)
      rawRules = source(theme)
    } else if (typeof source !== 'function') {
      rawRules = source
    } else {
      throw new Error('defineStyles((theme) => ...) requires defineThemes() to be called first.')
    }
  }

  const context: ResolveRuntimeContext = {
    orderedBreakpoints: orderedBreakpoints,
    activeBreakpointIndex: activeBreakpointIndex,
    insets: insets,
  }
  const compiled = compileRulesMap(rawRules, context)

  if (internal !== undefined) {
    if (internal.__cache.size >= MAX_STYLESHEET_CACHE_ENTRIES) {
      internal.__cache.clear()
    }
    internal.__cache.set(cacheKey, compiled)
    internal.__cacheKey = cacheKey
    internal.__cachedSheet = compiled
  }

  return compiled
}
