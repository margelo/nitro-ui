import { render } from 'nitro-ui-harness'
import { Haptics, View, type HapticImpactStyle, type HapticNotificationType } from 'nitro-ui-renderer'

const impactStyles: HapticImpactStyle[] = ['light', 'medium', 'heavy', 'soft', 'rigid']
const notificationTypes: HapticNotificationType[] = ['success', 'warning', 'error']
const rounds = 2

/**
 * Plays every impact style, notification type and the selection feedback twice. Android records each call in the
 * vibrator service's history, so the host compares the entries this app added with the calls made here.
 */
export async function prepareHaptics(recordHistory: () => Promise<void>, verifyNative: (rounds: number) => Promise<void>) {
  await render(<View />)
  await recordHistory()

  return {
    run() {
      for (let round = 0; round < rounds; round++) {
        for (const style of impactStyles) Haptics.impact(style)
        for (const type of notificationTypes) Haptics.notification(type)
        Haptics.selection()
      }
    },
    async verify() {
      await verifyNative(rounds)
    },
  }
}
