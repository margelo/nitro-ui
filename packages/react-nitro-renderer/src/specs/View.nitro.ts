import { iOS, type HybridObject } from 'nitro-modules'
import type { Frame } from './Frame'
import type { Corner } from './Corner'
import type { GestureRecognizer } from './Gestures/GestureRecognizer.nitro'
import type { AnimationCurve } from './Animations/AnimationCurve'
import type { Animator } from './Animations/Animator.nitro'

export * from '#nitro/View'

export type CornerCurve = "circular" | "continuous"

export type Point3D = {
  x: number
  y: number
  z: number
}

@iOS({
  language: 'swift',
  allowMultipleImplementations: true,
  allowInheritance: true,
  protocolConformances: [{ protocol: 'View' }],
  implementation: {
    className: 'HybridView',
  },
})
export declare class View extends HybridObject {
  public constructor()

  /**
   * The parent view set by appendChild or insertBefore.
   * Returns the existing HybridView, or undefined for roots and detached views.
   */
  readonly parent?: View

  /**
   * We interact with yoga from typescript using static hermes ffi, which
   * doesn't support complex types. This is the c-pointer to the yoga node of this view.
   * It's a 64-bit Double with the bit pattern of a unsigned 64-bit Int (UInt64 in Swift).
   */
  readonly yogaNodePtr: number

  /**
   * The background color as an unsigned 32-bit `0xRRGGBBAA` sRGB number.
   * Returns `0x00000000` when unset or the native color cannot be represented as RGB.
   */
  readonly backgroundColor?: number
   /**
   * Sets a fixed sRGB color in `0xRRGGBBAA` format (alpha is the last byte).
   * For example, `0xff0000ff` is opaque red and `0x00000000` is transparent.
   * @throws If color is not a finite integer between `0` and `0xffffffff`.
   */
  setBackgroundColor(color: number): void

  /**
   * The opacity of the view and its children, from 0 (transparent) to 1 (opaque).
   * Defaults to 1.
   */
  opacity: number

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

  /** Scales each axis around the view's center without changing its layout or translation. */
  setScale(x: number, y: number, z: number): void
  readonly scale: Point3D

  getFrame(): Frame
  setFrame(frame: Frame): void
  
  appendChild(child: View): void;
  insertBefore(child: View, beforeChild: View): void;
  removeChild(child: View): void; 
  /**
   * Called right after updating props.
   */
  afterUpdate(): void

  setGestureRecognizers(gestureRecognizers?: GestureRecognizer[]): void
  isUserInteractionEnabled: boolean

  animate(duration: number, curve: AnimationCurve, animations: () => void): Animator
}
