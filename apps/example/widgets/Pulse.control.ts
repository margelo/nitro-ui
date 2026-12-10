import { defineControl } from 'nitro-ui-widgets'
import { readPulseState, writePulseState } from './state'

export default defineControl({
  kind: 'example-pulse',
  displayName: { en: 'Nitro Pulse', de: 'Nitro Impuls' },
  description: {
    en: 'Tests a Control Center button control backed by shared App Group data.',
    de: 'Testet einen Kontrollzentrum-Button mit App-Group-Daten.',
  },
  type: 'button',
  icon: 'bolt.fill',
  tint: 'indigo',
  state() {
    const current = readPulseState()
    return {
      title: `Pulse (${current.taps})`,
      icon: 'bolt.fill',
      tint: 'indigo',
    }
  },
  perform() {
    const current = readPulseState()
    writePulseState(current.taps + 1)
  },
})
