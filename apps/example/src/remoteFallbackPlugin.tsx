import type { ModuleFederationRuntimePlugin } from 'nitro-ui-mf'
import { View } from 'nitro-ui-renderer'
import { Text } from './Text'

/**
 * Shows a message in place of a remote module that fails to load, such as when no remote server runs.
 * app.json lists it in the nitro-ui-mf plugin's `runtimePlugins`.
 */
export default function remoteFallbackPlugin(): ModuleFederationRuntimePlugin {
  return {
    name: 'example-remote-fallback',

    errorLoadRemote(args) {
      // Other lifecycles, such as reading a remote's manifest, have recoveries of their own.
      if (args.lifecycle !== 'onLoad') {
        return undefined
      }

      const reason = args.error instanceof Error ? args.error.message : String(args.error)

      function RemoteUnavailable() {
        return (
          <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
            <Text fontSize={16}>{`${args.id} is unavailable.`}</Text>
            <Text fontSize={13} color="gray" layout={{ marginTop: 8 }}>
              {reason}
            </Text>
          </View>
        )
      }

      return { default: RemoteUnavailable }
    },
  }
}
