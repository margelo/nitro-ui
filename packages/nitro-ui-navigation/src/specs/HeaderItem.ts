import type { Image } from 'nitro-ui-renderer/hybrids'

/** An action in a navigation bar menu. */
export interface NativeHeaderMenuAction {
  /** Passed to the screen's `onHeaderItemPress` when the action is chosen. */
  id: string
  label: string
  /** The SF Symbol shown on iOS. */
  sfSymbol: string | undefined
  /** The icon shown when no SF Symbol is set. */
  image: Image | undefined
  destructive: boolean
  disabled: boolean
  checked: boolean
}

/** A button in the navigation bar, or a button that opens a menu. */
export interface NativeHeaderItem {
  /** Passed to the screen's `onHeaderItemPress` when a button without a menu is pressed. */
  id: string
  /** The button's text, and its accessibility label when it shows an icon. */
  label: string
  /** The SF Symbol shown on iOS. */
  sfSymbol: string | undefined
  /** The icon shown when no SF Symbol is set. */
  image: Image | undefined
  /** Uses the prominent style on iOS 26 and later. */
  prominent: boolean
  disabled: boolean
  /** When set, pressing the button opens these actions. */
  menu: NativeHeaderMenuAction[] | undefined
}

/** A search field in the navigation bar. */
export interface NativeHeaderSearchBar {
  placeholder: string | undefined
  /** Whether the field hides as the content scrolls up. iOS only. */
  hidesWhenScrolling: boolean
}
