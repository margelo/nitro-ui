import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Frame } from './Frame'
import type { Corner } from './Corner'
import type { GestureRecognizer } from './Gestures/GestureRecognizer.nitro'
import type { AnimationCurve } from './Animations/AnimationCurve'
import type { Animator } from './Animations/Animator.nitro'
import type { EdgeInsets } from './EdgeInsets'

export * from '#nitro/View'

export type CornerCurve = "circular" | "continuous"

export type Point3D = {
  x: number
  y: number
  z: number
}

/**
 * An action screen reader users can perform on a view.
 * `activate`, `increment`, `decrement`, `longpress`, `escape`, `magicTap`, `expand` and `collapse`
 * map to the platform's own actions. Any other name is a custom action, read as `label`.
 */
export type AccessibilityAction = {
  name: string
  label?: string
}

/** Whether a checkbox, switch or toggle button is on, off, or partly on. */
export type AccessibilityCheckedState = 'checked' | 'unchecked' | 'mixed'

/** The kind of element a view is to screen readers. Leave it unset for a plain view. */
export type AccessibilityRole =
  | 'alert'
  | 'button'
  | 'checkbox'
  | 'combobox'
  | 'dialog'
  | 'grid'
  | 'group'
  | 'heading'
  | 'img'
  | 'link'
  | 'list'
  | 'listitem'
  | 'menu'
  | 'menubar'
  | 'menuitem'
  | 'progressbar'
  | 'radio'
  | 'radiogroup'
  | 'scrollbar'
  | 'searchbox'
  | 'slider'
  | 'spinbutton'
  | 'switch'
  | 'tab'
  | 'tablist'
  | 'timer'
  | 'toolbar'

@Android({
  language: 'kotlin',
  allowMultipleImplementations: true,
  allowInheritance: true,
})
@iOS({
  language: 'swift',
  allowMultipleImplementations: true,
  allowInheritance: true,
  protocolConformances: [{ protocol: 'View' }],
})
export declare class View extends HybridObject {
  protected constructor()

  /**
   * The parent view set by appendChild or insertBefore.
   * Returns the existing HybridView, or undefined for roots and detached views.
   */
  readonly parent?: View

  /**
   * The safe area insets relative to this view's bounds, in points.
   * Insets are zero while detached or when the view is entirely inside its parent's safe area.
   */
  readonly safeAreaInsets: EdgeInsets

  /** Bit pattern of the native layout node pointer, carried in a Hermes number. */
  readonly layoutNodePtr: number

  /** Clips descendants to this view's bounds when layout.overflow is hidden. */
  clipsToBounds: boolean

  /**
   * The background color as an unsigned 32-bit `0xRRGGBBAA` sRGB number.
   * Returns `undefined` when unset or the native color cannot be represented as RGB.
   */
  readonly backgroundColor?: number
   /**
   * Sets a fixed sRGB color in `0xRRGGBBAA` format (alpha is the last byte).
   * For example, `0xff0000ff` is opaque red and `0x00000000` is transparent.
   * Replaces the current background. Pass `undefined` to remove it.
   * @throws If color is not a finite integer between `0` and `0xffffffff`.
   */
  setBackgroundColor(color?: number): void

  /**
   * The opacity of the view and its children, from 0 (transparent) to 1 (opaque).
   * Defaults to 1.
   */
  opacity: number

  /** Hides or reveals the native subtree while keeping it mounted. */
  setHidden(hidden: boolean): void

  borderWidth?: number
  readonly borderColor?: number
  setBorderColor(color?: number): void
  cornerRadius: number
  /**
   * The corners rounded by cornerRadius. Defaults to all four corners.
   * Pass an empty array to leave every corner square.
   */
  maskedCorners: Corner[]
  cornerCurve: CornerCurve

  setTranslation(x: number, y: number, z: number): void
  readonly translation: Point3D

  /**
   * Scales each axis around the view's center without changing its layout or translation.
   * On iOS, each exact zero is applied as `0.00001` to avoid broken UIKit transform animations.
   * The `scale` getter returns these applied values. Use `opacity = 0` to fully hide the view.
   * @see https://stackoverflow.com/questions/25964224/cgaffinetransformscale-not-working-with-zero-scale
   * @see https://stackoverflow.com/questions/75793513/uiview-animation-downscale-instantly-hides-the-view
   */
  setScale(x: number, y: number, z: number): void
  /** Applied scale factors, including the zero substitution described in `setScale`. */
  readonly scale: Point3D

  /**
   * Rotates the view clockwise around its center by `degrees`, without changing its layout,
   * translation, or scale. iOS animates between two angles along the shorter direction.
   */
  setRotation(degrees: number): void
  /** Applied rotation in degrees. iOS reports an equivalent angle between -180 and 180. */
  readonly rotation: number

  getFrame(): Frame
  /**
   * The view's frame in its window's coordinates, in points. It includes the transforms of the view and its
   * ancestors and the scroll offsets of scroll views, so a scaled or rotated view returns its bounding box.
   * During an animation it returns where the view is on screen at that moment.
   * A view that isn't in a window is measured relative to its topmost ancestor.
   */
  getFrameInWindow(): Frame
  setFrame(frame: Frame): void
  
  appendChild(child: View): void;
  insertBefore(child: View, beforeChild: View): void;
  removeChild(child: View): void; 
  /**
   * Called after initial setup and after a React update runs a registered prop setter.
   */
  afterUpdate(): void

  setGestureRecognizers(gestureRecognizers?: GestureRecognizer[]): void
  isUserInteractionEnabled: boolean

  /**
   * Whether screen readers treat this view as one element, reading its children together.
   * Maps to `isAccessibilityElement` on iOS and screen reader focus on Android.
   */
  accessible: boolean
  /**
   * The text screen readers read for this view instead of its content.
   * Pass `undefined` to fall back to the content.
   */
  ariaLabel?: string
  /**
   * Describes what happens when the user acts on this view, read after the label.
   * Maps to `accessibilityHint` on iOS and the node's hint text on Android.
   */
  accessibilityHint?: string
  /**
   * Tells screen readers what kind of element this view is.
   * Maps to `accessibilityTraits` on iOS and the node's class name or heading on Android.
   */
  role?: AccessibilityRole
  /** Screen readers read the view as disabled. It doesn't block touches. */
  ariaDisabled: boolean
  /** Screen readers read the view as selected, such as the current tab. */
  ariaSelected: boolean
  /** Whether a checkbox, switch or toggle button is on. Pass `undefined` for a view that can't be checked. */
  ariaChecked?: AccessibilityCheckedState
  /** Whether a disclosure is expanded. Pass `undefined` for a view that can't expand. */
  ariaExpanded?: boolean
  /** Screen readers read the view as busy, such as while it loads. */
  ariaBusy: boolean
  /**
   * Hides this view and its children from screen readers, such as a decorative image.
   * Maps to `accessibilityElementsHidden` on iOS and hidden descendants on Android.
   */
  ariaHidden: boolean
  /** The lower bound of a range value, such as a slider's minimum. */
  ariaValueMin?: number
  /** The upper bound of a range value. */
  ariaValueMax?: number
  /** The current value in the range. */
  ariaValueNow?: number
  /** Read instead of `ariaValueNow`, such as "50 percent". */
  ariaValueText?: string
  /** The actions screen reader users can perform on this view. */
  accessibilityActions?: AccessibilityAction[]
  /** Called with the action's name when a screen reader user performs one of `accessibilityActions`. */
  onAccessibilityAction?: (actionName: string) => void
  /**
   * Screen readers ignore this view's siblings, such as the screen behind a custom alert.
   * Maps to `accessibilityViewIsModal` on iOS. Android hides the siblings and names the view as a pane.
   */
  ariaModal: boolean

  animate(duration: number, curve: AnimationCurve, animations: () => void): Animator
  /**
   * Animated the changes with spring.
   * @param duration The duration of the spring animation in seconds.
   * @param dampingRatio The damping ratio to apply to the initial acceleration and oscillation. To smoothly decelerate the animation without oscillation, specify a value of 1. Specify values closer to 0 to create less damping and more oscillation.
   * @param animations Callback with the changes to perform.
   */
  animateSpring(duration: number, dampingRatio: number, animations: () => void): Animator
}
