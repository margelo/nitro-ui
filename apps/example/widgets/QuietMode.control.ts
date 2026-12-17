import { defineControl } from 'nitro-ui-widgets'
import { readQuietModeState, writeQuietModeState } from './state'

export default defineControl({
  kind: 'example-quiet-mode',
  displayName: { en: 'Quiet Mode', de: 'Ruhemodus' },
  description: {
    en: 'Tests a Control Center toggle control with custom status text.',
    de: 'Testet einen Kontrollzentrum-Schalter mit eigenem Statustext.',
  },
  type: 'toggle',
  icon: 'moon.fill',
  tint: 'purple',
  state() {
    const current = readQuietModeState()
    return {
      isOn: current.quiet,
      title: 'Quiet Mode',
      icon: current.quiet ? 'moon.fill' : 'sun.max.fill',
      tint: current.quiet ? 'purple' : 'orange',
      status: current.quiet ? 'Silenced' : 'Active',
    }
  },
  perform(isOn) {
    writeQuietModeState(isOn)
  },
})
