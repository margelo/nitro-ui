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
  parameters: [
    { name: 'step', title: { en: 'Increment Step', de: 'Schritt' }, type: 'number', default: 1 },
  ] as const,
  promptsForUserConfiguration: true,
  push: true,
  state(context) {
    const current = readPulseState()
    return {
      title: `Pulse (${current.taps})`,
      status: `+${context.configuration.step}`,
      icon: 'bolt.fill',
      tint: 'indigo',
    }
  },
  perform(context) {
    const current = readPulseState()
    writePulseState(current.taps + context.configuration.step)
  },
})
