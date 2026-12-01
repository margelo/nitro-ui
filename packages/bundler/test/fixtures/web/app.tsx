import { registerApp, Text, View } from 'react-nitro-renderer'
import { Platform } from 'react-nitro-core'

function App() {
  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>{Platform.select({ ios: 'iOS', android: 'Android', web: 'Web' })}</Text>
    </View>
  )
}

registerApp(App)
