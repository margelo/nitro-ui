import { processColor, registerView, viewPropsSetters, type ColorValue, type SharedViewProps } from 'react-nitro-renderer'
import { RoutePickerButton as NativeRoutePickerButton } from './specs/RoutePickerButton.nitro'

/** Props for a {@link RoutePickerButton}. */
export interface RoutePickerButtonProps extends Omit<SharedViewProps, 'children'> {
  tintColor?: ColorValue
  /** iOS only. The icon color while playing to an external device. */
  activeTintColor?: ColorValue
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    RoutePickerButton: { view: NativeRoutePickerButton; props: RoutePickerButtonProps }
  }
}

/**
 * Opens the system output picker: AirPlay and Bluetooth on iOS, the output
 * switcher on Android. Give it a size, such as 44 by 44 points.
 */
export const RoutePickerButton = registerView('RoutePickerButton', () => new NativeRoutePickerButton(), {
  ...viewPropsSetters,
  tintColor: (view, color) => { view.tintColor = color === undefined ? undefined : processColor(color) },
  activeTintColor: (view, color) => { view.activeTintColor = color === undefined ? undefined : processColor(color) },
})
