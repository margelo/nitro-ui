import type { Image } from 'nitro-ui-renderer/hybrids'
import type { NativeHeaderItem, NativeHeaderMenuAction } from './specs/HeaderItem'

interface HeaderItemBase {
  /** The button's text, and its accessibility label when it shows an icon. */
  label: string
  /** The SF Symbol shown on iOS. Use `Platform.select` to pass `image` on Android. */
  sfSymbol?: string
  /** The icon shown where no SF Symbol is set. Without either, the button shows `label`. */
  image?: Image
  disabled?: boolean
}

/** A navigation bar button that calls `onPress`. */
export interface HeaderButton extends HeaderItemBase {
  /** Uses the prominent style on iOS 26 and later, such as for a screen's main action. */
  prominent?: boolean
  onPress: () => void
}

/** A navigation bar button that opens a menu of `actions`. */
export interface HeaderMenu extends HeaderItemBase {
  actions: HeaderMenuAction[]
}

export type HeaderItem = HeaderButton | HeaderMenu

/** An action in a {@link HeaderMenu}. */
export interface HeaderMenuAction {
  label: string
  /** The SF Symbol shown on iOS. */
  sfSymbol?: string
  /** The icon shown where no SF Symbol is set. */
  image?: Image
  /** Shows the action in red, for actions that delete or remove something. */
  destructive?: boolean
  disabled?: boolean
  /** Shows a checkmark next to the action. */
  checked?: boolean
  onPress: () => void
}

/** A search field in the navigation bar. */
export interface HeaderSearchBarOptions {
  placeholder?: string
  /** Whether the field hides as the content scrolls up. Defaults to true. iOS only. */
  hideWhenScrolling?: boolean
  /** Called with the field's text after each change. */
  onChangeText?: (text: string) => void
  /** Called with the field's text when the keyboard's search key is pressed. */
  onSearchButtonPress?: (text: string) => void
}

/** The native header items for one side of the bar, and the functions their IDs call. */
interface NativeHeaderItems {
  items: NativeHeaderItem[]
  handlers: Map<string, () => void>
}

/** Gives every button and action an ID that native code reports back when it is pressed. */
export function nativeHeaderItems(side: string, items: HeaderItem[] | undefined): NativeHeaderItems {
  const handlers = new Map<string, () => void>()
  const nativeItems = (items ?? []).map((item, index): NativeHeaderItem => {
    const id = `${side}.${index}`
    let menu: NativeHeaderMenuAction[] | undefined
    if ('actions' in item) {
      menu = item.actions.map((action, actionIndex): NativeHeaderMenuAction => {
        const actionId = `${id}.${actionIndex}`
        handlers.set(actionId, action.onPress)
        return {
          id: actionId,
          label: action.label,
          sfSymbol: action.sfSymbol,
          image: action.image,
          destructive: action.destructive ?? false,
          disabled: action.disabled ?? false,
          checked: action.checked ?? false,
        }
      })
    } else {
      handlers.set(id, item.onPress)
    }
    return {
      id: id,
      label: item.label,
      sfSymbol: item.sfSymbol,
      image: item.image,
      prominent: 'prominent' in item ? item.prominent ?? false : false,
      disabled: item.disabled ?? false,
      menu: menu,
    }
  })
  return { items: nativeItems, handlers: handlers }
}
