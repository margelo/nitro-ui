import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DevMenu'

/** Controls the Debug menu opened by {@linkcode DevMenu.toggle}. */
@Android({ language: 'kotlin', implementation: { className: 'HybridDevMenu' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridDevMenu',
  },
})
export declare class DevMenu extends HybridObject {
  /**
   * Replaces the action that opens the server list.
   * Pass `undefined` before destroying the runtime to clear it and close the menu.
   */
  static setOnSwitchServer(onSwitchServer?: () => void): void
  /**
   * Sets the action that opens the fullscreen widget preview sheet, or clears it when `undefined`.
   * The "Open Widget Preview" row appears in the menu only while an action is set.
   */
  static setOnOpenWidgetPreview(onOpenWidgetPreview?: () => void): void
  /** Updates whether the selected server's connection is open. */
  static setConnected(isConnected: boolean): void
  /** Opens the menu, or closes it when it is already visible. */
  static toggle(): void
  /** Closes the menu without clearing its actions. */
  static hide(): void
}
