import { expect } from 'nitro-ui-harness'
import { OTANative, type NativeOTAState } from 'nitro-ota'

const iterations = 128
const probePayload = 'nitro-ota-performance-probe'
const expectedDigest = '68468b9240156750877bd59fa0c199c0e62ab524b852ff010be24425347bde11'
const missingSha = '0'.repeat(64)

export async function prepareOTANativeBridge() {
  // Warm the native OTA store outside the measured window.
  const initial = OTANative.getState()
  expect(initial.installId.length).toBeGreaterThan(0)

  let lastState: NativeOTAState | undefined
  let lastDigest = ''
  let lastExists = true

  return {
    async run() {
      for (let index = 0; index < iterations; index += 1) {
        lastState = OTANative.getState()
        lastExists = OTANative.hasObject(missingSha)
        lastDigest = OTANative.sha256Hex(probePayload)
      }
    },
    verify() {
      expect(lastState).toBeDefined()
      if (lastState !== undefined) {
        expect(lastState.installId).toBe(initial.installId)
        expect(lastState.hbcVersion).toBeGreaterThan(0)
      }
      expect(lastExists).toBe(false)
      expect(lastDigest).toBe(expectedDigest)
    },
  }
}
