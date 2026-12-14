export interface AnimationOptions {
  /**
   * How many times the animation plays, as a whole number of at least 1. `Infinity` repeats it until it is stopped.
   * Like UIKit, the views end at the values set in the changes callback, also after an autoreversed play.
   * @default 1
   */
  repeatCount?: number
  /**
   * Whether every second play runs backwards.
   * @default false
   */
  autoreverses?: boolean
}
