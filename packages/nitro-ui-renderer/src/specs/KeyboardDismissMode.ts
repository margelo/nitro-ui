/**
 * Whether dragging a scrollable view dismisses the keyboard, matching React Native's `keyboardDismissMode`.
 * - `none`: Dragging leaves the keyboard open.
 * - `on-drag`: The keyboard hides when the drag starts.
 * - `interactive`: iOS moves the keyboard with the finger and hides it on a downward drag. Android treats it as `none`.
 */
export type KeyboardDismissMode = 'none' | 'on-drag' | 'interactive'
