import { registerApp, Text, useColorScheme } from 'nitro-ui-renderer'

function App() {
  return <Text>Version 2 in {useColorScheme()} mode</Text>
}

registerApp(App)
