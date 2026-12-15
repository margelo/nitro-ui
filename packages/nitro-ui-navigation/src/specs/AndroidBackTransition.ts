export enum AndroidBackSwipeEdge {
  Left,
  Right,
}

/** Values for the current frame of an Android predictive back transition. Distances are in dp. */
export interface AndroidBackTransitionInput {
  /** System gesture progress, decreasing again when the gesture is cancelled. */
  progress: number
  /** Progress of the finishing animation, starting when Android commits the gesture. */
  completion: number
  swipeEdge: AndroidBackSwipeEdge
  touchOffsetY: number
  width: number
  height: number
}

/** Transforms are relative to the screen before the gesture. Omitted values use its original style. */
export interface AndroidBackTransitionStyle {
  scale?: number
  translateX?: number
  translateY?: number
  opacity?: number
  cornerRadius?: number
}

export interface AndroidBackTransitionFrame {
  /** The screen the user is leaving. */
  outgoing?: AndroidBackTransitionStyle
  /** The previous screen in the stack. */
  incoming?: AndroidBackTransitionStyle
}

/** Called synchronously on the UI thread. Compute a frame without changing application state. */
export type AndroidBackTransition = (input: AndroidBackTransitionInput) => AndroidBackTransitionFrame
