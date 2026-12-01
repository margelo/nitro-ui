import { Platform } from 'react-nitro-core'
import { View } from 'react-nitro-renderer'
import { Text } from './Text'

export function PlatformScreen() {
  const greeting = Platform.select({ ios: 'Hello from iOS', android: 'Hello from Android', web: 'Hello from the web' })
  const color = Platform.select({ ios: 0x007affff, android: 0x3ddc84ff, web: 0xff6b00ff })

  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <View style={{ background: color, cornerRadius: 12 }} layout={{ width: 120, height: 120, marginBottom: 16 }} />
      <Text fontSize={22}>{greeting}</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 8 }}>{`Platform.OS is ${Platform.OS}`}</Text>
    </View>
  )
}
