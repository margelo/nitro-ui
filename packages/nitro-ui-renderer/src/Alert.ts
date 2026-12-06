import {
  Alert as NativeAlert,
  type AlertButton as NativeAlertButton,
  type AlertButtonStyle,
  type AlertOptions,
} from './specs/Alert.nitro'

export type { AlertButtonStyle, AlertOptions }

export interface AlertButton extends NativeAlertButton {
  /** Called after the alert closes because this button was pressed. */
  onPress?: () => void
}

// Shared rather than created per call. Native code only reads it.
const defaultButtons: AlertButton[] = [{ text: 'OK' }]

export const Alert = {
  /**
   * Shows a native alert with a title, an optional message, and buttons, which default to a single OK.
   * Resolves after the pressed button's `onPress` runs, or when the alert is dismissed without a button.
   * Android shows at most three buttons. An alert has at most one `cancel` button.
   */
  async alert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions): Promise<void> {
    const shown = buttons === undefined || buttons.length === 0 ? defaultButtons : buttons
    // Native reads only the text and style of each button, so the caller's array is passed as it is.
    const index = await NativeAlert.show(title, message, shown, options)
    if (index === undefined) return
    shown[index]?.onPress?.()
  },
}
