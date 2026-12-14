import { CallstackOTADriver, OTA } from 'nitro-ota'
import { Platform } from 'nitro-ui-core'

OTA.configure({
  driver: new CallstackOTADriver({
    appId: 'com.example.app',
    catalogBaseUrl: 'https://ota.example.com',
    publicKeys: {
      k1: '<base64-encoded-32-byte-ed25519-public-key>',
    },
  }),
  platform: Platform.OS === 'android' ? 'android' : 'ios',
  channel: 'production',
  onEvent(event) {
    if (event.type === 'error') {
      console.warn('OTA error:', event.phase, event.message)
    }
  },
})
