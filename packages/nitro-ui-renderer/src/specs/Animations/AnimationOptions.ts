export interface AnimationOptions {
  /**
   * How many times the animation plays, as a whole number from 1 to 2147483647. `Infinity` repeats it until it is stopped.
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
