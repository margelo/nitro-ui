import { Platform } from 'nitro-ui-core'
import { View } from 'nitro-ui-renderer'
import { millisecondsBeforeWindow } from './startup'
import { Text } from './Text'

export function PlatformScreen() {
  const greeting = Platform.select({ ios: 'Hello from iOS', android: 'Hello from Android' })
  // Above zero when a service started the app, or when this window replaced a closed one.
  const beforeWindow = millisecondsBeforeWindow()
  const color = Platform.select({ ios: 0x007affff, android: 0x3ddc84ff })

  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <View style={{ background: color, cornerRadius: 12 }} layout={{ width: 120, height: 120, marginBottom: 16 }} />
      <Text fontSize={22}>{greeting}</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 8 }}>{`Platform.OS is ${Platform.OS}`}</Text>
      {beforeWindow > 0 ? (
        <Text fontSize={14} color="gray" layout={{ marginTop: 8 }}>{`JavaScript ran ${beforeWindow} ms before this window`}</Text>
      ) : null}
    </View>
  )
}
