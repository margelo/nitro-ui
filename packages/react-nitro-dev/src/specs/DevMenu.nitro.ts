import type { HybridObject } from 'nitro-modules'

/** Controls the Debug menu opened by {@linkcode DevMenu.toggle}. */
export interface DevMenu extends HybridObject<{ ios: 'swift' }> {
  /**
   * Replaces the action that opens the server list.
   * Pass `undefined` before destroying the runtime to clear it and close the menu.
   */
  setOnSwitchServer(onSwitchServer?: () => void): void
  /** Updates whether the selected server's connection is open. */
  setConnected(isConnected: boolean): void
  /** Opens the menu, or closes it when it is already visible. */
  toggle(): void
  /** Closes the menu without clearing its actions. */
  hide(): void
}
