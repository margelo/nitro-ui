import { useLayoutEffect, useMemo, useState } from 'react'
import { GestureRecognizerState, LongPressGestureRecognizer, View } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'

type Routes = { Home: undefined; Settings: undefined }
const Stack = createStackNavigator<Routes>()

function Item({ text, onTap }: { text: string; onTap: () => void }) {
  const press = useMemo(() => {
    const gesture = new LongPressGestureRecognizer()
    gesture.minimumPressDuration = 0
    gesture.onLongPress = ({ state }) => {
      if (state === GestureRecognizerState.Ended) onTap()
    }
    return gesture
  }, [onTap])
  return (
    <Text
      layout={{ paddingHorizontal: 12, paddingVertical: 14, margin: 12 }}
      style={{ background: 'rgba(120, 120, 128, 0.25)', cornerRadius: 6 }}
      gestureRecognizers={[press]}
    >
      {text}
    </Text>
  )
}

let signOutRef: () => void = () => {}

function Home() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  return (
    <View layout={{ flex: 1, paddingTop: 120 }} style={{ background: '#dbeafe' }}>
      <Text>Signed in home</Text>
      <Item text="Open settings" onTap={() => navigation.push('Settings')} />
    </View>
  )
}

function Settings() {
  return (
    <View layout={{ flex: 1, paddingTop: 40 }} style={{ background: '#fde68a' }}>
      <Text>Settings sheet</Text>
      <Item text="Sign out" onTap={() => signOutRef()} />
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const [signedIn, setSignedIn] = useState(true)
  signOutRef = () => setSignedIn(false)
  if (!signedIn) {
    return (
      <View layout={{ flex: 1, paddingTop: 120, alignItems: 'center' }} style={{ background: '#bbf7d0' }}>
        <Text>Login screen</Text>
        <Item text="Sign in" onTap={() => setSignedIn(true)} />
      </View>
    )
  }
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={Home} />
        <Stack.Screen name="Settings" component={Settings} options={{ presentation: 'modal' }} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
