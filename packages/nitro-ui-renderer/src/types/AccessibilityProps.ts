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
}
