import { Widgets } from 'nitro-ui-widgets'

/** The focuses the app and the Agenda widget's button cycle through. */
export const focuses = ['Ship widgets', 'Write docs', 'Review PRs']

/** The focus stored in the App Group. Check its shape, since any app version may have written it. */
export function storedFocus(): string | null {
  const data = Widgets.getData('agenda')
  if (typeof data === 'object' && data !== null && 'focus' in data && typeof data.focus === 'string') return data.focus
  return null
}

/** Stores the focus after the current one, which also reloads the Agenda widget and the Next focus control. */
export function nextFocus(): string {
  const current = storedFocus()
  const next = focuses[(focuses.indexOf(current ?? '') + 1) % focuses.length] ?? 'Ship widgets'
  Widgets.setData('agenda', { focus: next })
  Widgets.reloadControls('next-focus')
  return next
}
