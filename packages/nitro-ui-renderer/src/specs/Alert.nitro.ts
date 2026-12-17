import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Alert'

/**
 * How a button looks.
 * - `default`: a regular button.
 * - `cancel`: dismisses without taking an action. An alert has at most one.
 * - `destructive`: deletes or discards data, shown in red.
 */
export type AlertButtonStyle = 'default' | 'cancel' | 'destructive'

export interface AlertButton {
  text: string
  /** Defaults to `'default'`. */
  style?: AlertButtonStyle
}

export interface AlertOptions {
  /**
   * On Android, lets a tap outside the alert or the back button dismiss it without pressing a button.
   * Defaults to `false`. iOS alerts can only be dismissed with a button.
   */
  cancelable?: boolean
}

@Android({ language: 'kotlin', implementation: { className: 'HybridAlert' } })
@iOS({ language: 'swift', implementation: { className: 'HybridAlert' } })
export declare class Alert extends HybridObject {
  /**
   * Shows a native alert and resolves with the index of the pressed button,
   * or `undefined` when the alert was dismissed without one.
   */
  static show(
    title: string,
    message: string | undefined,
    buttons: AlertButton[],
    options: AlertOptions | undefined,
  ): Promise<number | undefined>
}
