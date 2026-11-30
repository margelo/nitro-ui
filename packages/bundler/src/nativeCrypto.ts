import { resolve } from 'node:path'
import type { Plugin } from 'rolldown'

/** Use the app's native crypto module even when a linked dependency imports it. */
export function nativeCrypto(entry: string): Plugin {
  const appEntry = resolve(entry)
  return {
    name: 'native-crypto',
    resolveId: {
      filter: { id: /^(?:node:)?crypto$/ },
      handler() {
        return this.resolve('react-native-quick-crypto', appEntry)
      },
    },
  }
}
