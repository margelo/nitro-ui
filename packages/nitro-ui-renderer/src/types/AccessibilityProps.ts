import type { AccessibilityRole } from "../specs/View.nitro"

/** The kind of element a view is to screen readers. `none` and `presentation` clear the role. */
export type Role = AccessibilityRole | 'none' | 'presentation'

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
}
