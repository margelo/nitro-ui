import { defineControl } from 'nitro-ui-widgets'
import { focuses, nextFocus, storedFocus } from './focus'

// A Control Center button, on iOS 18 and later, that moves to the next focus like the Agenda widget's button.
export default defineControl({
  kind: 'next-focus',
  type: 'button',
  displayName: { en: 'Next focus', de: 'Nächster Fokus' },
  description: { en: 'Moves on to your next focus.', de: 'Wechselt zu deinem nächsten Fokus.' },
  icon: 'arrow.trianglehead.2.clockwise',
  tint: '#FF9500',
  state() {
    return { title: storedFocus() ?? focuses[0] }
  },
  perform() {
    nextFocus()
  },
})
