import type { NativeHeaderButton, TabBarImage } from './specs/NavigationScreen.nitro'
import type { TabBarIcon } from './TabNavigationOptions'

/** A button in the native navigation bar. */
export interface HeaderButton {
  type: 'button'
  /** The button's text. With an icon, its accessibility label. */
  label: string
  /**
   * The button's icon, in the same form as `tabBarIcon`: an image, or an SF Symbol on iOS.
   * Use `Platform.select` from `nitro-core` to pass a different icon on each platform. Without one, the button shows `label`.
   */
  icon?: TabBarIcon
  disabled?: boolean
  onPress: () => void
}

export function nativeHeaderButtons(buttons: HeaderButton[] | undefined): NativeHeaderButton[] {
  return (buttons ?? []).map((button) => {
    const icon = button.icon
    let image: TabBarImage | undefined
    let sfSymbol: string | undefined
    if (icon !== undefined && 'sfSymbol' in icon) sfSymbol = icon.sfSymbol
    else image = icon
    return { label: button.label, image: image, sfSymbol: sfSymbol, disabled: button.disabled ?? false, onPress: button.onPress }
  })
}
