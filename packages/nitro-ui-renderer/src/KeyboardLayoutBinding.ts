import type { ColorValue } from './ColorValue'
import type { SharedStyleProps } from './components/View'
import type { ListenerSubscription } from './specs/ListenerSubscription'
import type { ViewController } from './specs/ViewController.nitro'
import type { LayoutStyleProps } from './types/LayoutStyleProps'

export interface KeyboardGeometry {
  /** How far the docked keyboard reaches above the bottom edge of the screen's root view, in points. */
  height: number
  /** The height the keyboard is moving to. Equal to `height` while the keyboard rests. */
  targetHeight: number
}

const keyboardStyleKeys = [
  'opacity',
  'translateX',
  'translateY',
  'translateZ',
  'scale',
  'scaleX',
  'scaleY',
  'scaleZ',
  'rotate',
  'cornerRadius',
  'borderColor',
  'background',
] as const

/**
 * Style props that can follow the keyboard. iOS animates each of them through the values of a transition's keyframes.
 * A gradient background and `boxShadow` are left out: iOS could only show their value at the end of a transition.
 */
export type KeyboardStyleProps = Pick<SharedStyleProps<ColorValue>, (typeof keyboardStyleKeys)[number]>

/** What the function of `useKeyboardLayout` returns: layout props and the style props that can follow the keyboard. */
export type KeyboardLayoutProps = LayoutStyleProps & KeyboardStyleProps

/**
 * The key that marks `layout` and `style` props that carry a {@linkcode KeyboardLayoutBinding}. The binding itself is
 * under the key of its hook, so the bindings of two hooks stay apart when both results are spread into one prop.
 * Object spread copies symbol keys, so a binding stays with the props it is spread into, and `for...in` skips them,
 * so diffing props ignores it.
 */
export const keyboardLayoutKey = Symbol('useKeyboardLayout')

type BoundProps = KeyboardLayoutProps & { [keyboardLayoutKey]?: true; [hook: symbol]: unknown }

/** The function of one render of `useKeyboardLayout`, and the keyboard it follows. */
export class KeyboardLayoutBinding {
  private lastKeyboard: KeyboardGeometry | undefined
  private lastResult: KeyboardLayoutProps = {}

  constructor(
    readonly follower: KeyboardFollower,
    /** Returns the props that depend on the keyboard. They go on top of the rest of the view's `layout` and `style`. */
    readonly layout: (keyboard: KeyboardGeometry) => KeyboardLayoutProps,
    /** The key of the hook in the props that carry its result. A later result of the hook replaces an earlier one. */
    private readonly key: symbol,
  ) {}

  /** Props that carry this binding and nothing else. */
  props(): KeyboardLayoutProps {
    const props: BoundProps = { [keyboardLayoutKey]: true, [this.key]: this }
    return props
  }

  /**
   * The function's result for where the keyboard is. The follower has one object per keyboard change, so the views
   * bound to this binding share one call per change, through `layout` and `style` alike.
   */
  result(): KeyboardLayoutProps {
    const keyboard = this.follower.keyboard
    if (keyboard !== this.lastKeyboard) {
      this.lastResult = this.layout(keyboard)
      this.lastKeyboard = keyboard
    }
    return this.lastResult
  }

  /** The props of the last call. */
  get lastProps(): KeyboardLayoutProps {
    return this.lastResult
  }
}

/** Whether a `layout` or `style` prop carries a result of `useKeyboardLayout`. */
export function carriesKeyboardBindings(props: unknown): boolean {
  return typeof props === 'object' && props !== null && keyboardLayoutKey in props
}

/** The bindings that `props` carry, in the order in which their results were spread. */
export function keyboardLayoutBindingsOf(props: object): KeyboardLayoutBinding[] {
  const bindings: KeyboardLayoutBinding[] = []
  for (const key of Object.getOwnPropertySymbols(props)) {
    const value: unknown = Reflect.get(props, key)
    if (value instanceof KeyboardLayoutBinding) bindings.push(value)
  }
  return bindings
}

/** The results of `bindings` for where the keyboard is. A later binding's props go on top of an earlier one's. */
export function keyboardResult(bindings: readonly KeyboardLayoutBinding[]): KeyboardLayoutProps {
  let result: KeyboardLayoutProps | undefined
  let isCopy = false
  for (const binding of bindings) {
    const next = binding.result()
    if (result === undefined) {
      result = next
      continue
    }
    // The first result belongs to its binding.
    if (!isCopy) {
      result = { ...result }
      isCopy = true
    }
    Object.assign(result, next)
  }
  return result ?? {}
}

/** A prop of a view that carries keyboard layout bindings: its `layout` or its `style`. */
export abstract class KeyboardBoundProp {
  abstract readonly prop: 'layout' | 'style'
  /** The followers that report keyboard changes to this prop. None until React commits the view. */
  private followers: readonly KeyboardFollower[] = []

  constructor(
    /** The bindings that the prop carries, in the order in which their results were spread. */
    public bindings: readonly KeyboardLayoutBinding[],
  ) {}

  /** Applies the bindings' results for where the keyboard is. Returns whether the view's layout props changed. */
  abstract update(): boolean

  /**
   * Follows the keyboard for the bindings that the prop carries now. Returns whether the prop followed no keyboard
   * before.
   *
   * Call it in the commit phase only. React creates views while it renders, and it does not report the views of a
   * render that it discards, for example when a component next to them suspends. A view that followed the keyboard
   * from its creation on would keep doing so after React dropped it.
   */
  follow(): boolean {
    const started = this.followers.length === 0
    const followers = this.bindings.map((binding) => binding.follower)
    for (const follower of followers) follower.add(this)
    for (const follower of this.followers) {
      if (!followers.includes(follower)) follower.remove(this)
    }
    this.followers = followers
    return started
  }

  /** Stops following the keyboard. */
  unfollow(): void {
    for (const follower of this.followers) follower.remove(this)
    this.followers = []
  }
}

/** Follows the keyboard of one view controller while views are bound to it, with one layout pass per change. */
export class KeyboardFollower {
  private readonly props = new Set<KeyboardBoundProp>()
  private subscription: ListenerSubscription | undefined
  /** Where the keyboard was last seen. One object per change, so a binding keeps its result until the next one. */
  private last: KeyboardGeometry | undefined

  constructor(
    private readonly controller: ViewController,
    private readonly flushLayout: () => void,
  ) {}

  /** Where the keyboard is now. */
  get keyboard(): KeyboardGeometry {
    if (this.subscription !== undefined && this.last !== undefined) return this.last
    // Nothing reports changes while no view follows the keyboard.
    const height = this.controller.keyboardHeight
    if (this.last?.height !== height || this.last.targetHeight !== height) {
      this.last = { height: height, targetHeight: height }
    }
    return this.last
  }

  add(prop: KeyboardBoundProp): void {
    this.props.add(prop)
    if (this.subscription !== undefined) return
    // Keeps the object that views were laid out for before they were committed, unless the keyboard has moved since.
    this.last = this.keyboard
    this.subscription = this.controller.addOnKeyboardHeightChangedListener(this.onKeyboardChanged)
  }

  remove(prop: KeyboardBoundProp): void {
    this.props.delete(prop)
    if (this.props.size > 0 || this.subscription === undefined) return
    this.subscription.remove()
    this.subscription = undefined
  }

  private readonly onKeyboardChanged = (height: number, targetHeight: number): void => {
    if (this.subscription === undefined) return
    this.last = { height: height, targetHeight: targetHeight }
    let changed = false
    for (const prop of this.props) {
      if (prop.update()) changed = true
    }
    // On iOS the frames of this pass belong to the keyframe that is being laid out.
    if (changed) this.flushLayout()
    // About once per transition: the keyboard is at its target at the last keyframe or frame.
    if (__DEV__ && height === targetHeight) warnAboutUntakenProps(this.props)
  }
}

const warnings = new Set<string>()
const styleKeys: ReadonlySet<string> = new Set(keyboardStyleKeys)

/** Warns once about returned props that no view takes, usually because the result is not spread into one prop. */
function warnAboutUntakenProps(props: ReadonlySet<KeyboardBoundProp>): void {
  const bindings = new Map<KeyboardLayoutBinding, { layout: boolean; style: boolean }>()
  for (const bound of props) {
    for (const binding of bound.bindings) {
      const taken = bindings.get(binding) ?? { layout: false, style: false }
      taken[bound.prop] = true
      bindings.set(binding, taken)
    }
  }
  for (const [binding, taken] of bindings) {
    const untaken: { layout: string[]; style: string[] } = { layout: [], style: [] }
    for (const key in binding.lastProps) {
      const prop = styleKeys.has(key) ? 'style' : 'layout'
      if (!taken[prop]) untaken[prop].push(key)
    }
    for (const prop of ['layout', 'style'] as const) {
      const keys = untaken[prop].join(', ')
      const warning = `${prop}: ${keys}`
      if (keys === '' || warnings.has(warning)) continue
      warnings.add(warning)
      console.warn(
        `[useKeyboardLayout] The function returns ${keys}, but no view takes the result in its ${prop}, so the ` +
        `keyboard moves nothing with ${untaken[prop].length === 1 ? 'it' : 'them'}. Spread the result into the ` +
        `view's ${prop} as well: ${prop}={{ ...keyboard }}.`,
      )
    }
  }
}

const followers = new WeakMap<ViewController, KeyboardFollower>()

/** The follower of `controller`'s keyboard, shared by every view bound to it. */
export function keyboardFollower(controller: ViewController, flushLayout: () => void): KeyboardFollower {
  const existing = followers.get(controller)
  if (existing !== undefined) return existing
  const follower = new KeyboardFollower(controller, flushLayout)
  followers.set(controller, follower)
  return follower
}
