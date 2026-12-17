import type { AccessibilityAction, AccessibilityRole } from "../specs/View.nitro"

/** The kind of element a view is to screen readers. `none` and `presentation` clear the role. */
export type Role = AccessibilityRole | 'none' | 'presentation'

/** Passed to `onAccessibilityAction` when a screen reader user performs an action. */
export type AccessibilityActionEvent = {
  /** The `name` of the action from `accessibilityActions`. */
  actionName: string
}

/** Props that describe a view to screen readers such as VoiceOver and TalkBack. */
export type AccessibilityProps = {
  /**
   * Makes this view one screen reader element that reads its children together.
   * Defaults to `true` for `Text` and `TextInput`, and `false` for other views.
   */
  accessible?: boolean
  /**
   * The text screen readers read for this view instead of its content.
   * A grouped view without a label reads its children's text.
   */
  'aria-label'?: string
  /** Describes what happens when the user acts on this view, e.g. "Opens the message". Read after the label. */
  accessibilityHint?: string
  /** Tells screen readers what kind of element this view is, such as a button or a heading. */
  role?: Role
  /** Screen readers read the view as disabled. It doesn't block touches. */
  'aria-disabled'?: boolean
  /** Screen readers read the view as selected, such as the current tab. */
  'aria-selected'?: boolean
  /** Whether a checkbox, switch or toggle button is on. `'mixed'` is partly on. */
  'aria-checked'?: boolean | 'mixed'
  /** Whether a disclosure is expanded. Leave it unset for a view that can't expand. */
  'aria-expanded'?: boolean
  /** Screen readers read the view as busy, such as while it loads. */
  'aria-busy'?: boolean
  /** Hides this view and its children from screen readers, such as decorative content. */
  'aria-hidden'?: boolean
  /** The lower bound of a range value, such as a slider's minimum. */
  'aria-valuemin'?: number
  /** The upper bound of a range value. */
  'aria-valuemax'?: number
  /** The current value. With `aria-valuemin` and `aria-valuemax`, screen readers read it as a percentage. */
  'aria-valuenow'?: number
  /** Read instead of `aria-valuenow` when set, e.g. "50 percent". */
  'aria-valuetext'?: string
  /**
   * Actions screen reader users can perform, such as `{ name: 'increment' }` on a slider
   * or `{ name: 'delete', label: 'Delete message' }`. Requires `onAccessibilityAction`.
   */
  accessibilityActions?: readonly AccessibilityAction[]
  /** Called when a screen reader user performs one of `accessibilityActions`. */
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void
  /**
   * Screen readers ignore this view's siblings while it's shown, such as the content behind a
   * custom alert. Render the view as a sibling of the content it covers.
   */
  'aria-modal'?: boolean
}
