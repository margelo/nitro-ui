export type StackTransitionOperation = 'push' | 'pop'

export interface StackTransitionInput {
  operation: StackTransitionOperation
  /** Progress of the timed transition from 0 to 1. */
  progress: number
  /** Size of the transition container in points or dp. */
  width: number
  height: number
  isRTL: boolean
  isAndroid: boolean
}

export interface StackTransitionStyle {
  scale?: number
  translateX?: number
  translateY?: number
  opacity?: number
  /** Horizontal flip angle in degrees. */
  rotationY?: number
  /** Opacity of a black overlay over the screen. */
  dimOpacity?: number
  /** Insets used to clip the screen, as fractions of its width or height. */
  clipLeft?: number
  clipRight?: number
  clipTop?: number
  clipBottom?: number
}

export interface StackTransitionFrame {
  outgoing?: StackTransitionStyle
  incoming?: StackTransitionStyle
}

/** Computes styles synchronously on the UI thread. Return undefined at progress 0 to skip the animation. */
export type StackTransitionInterpolator = (input: StackTransitionInput) => StackTransitionFrame | undefined

/** Uses the native platform transition or runs a custom interpolator. */
export type StackTransition = 'system' | StackTransitionInterpolator
