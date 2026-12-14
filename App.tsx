import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import { GestureRecognizerState, LongPressGestureRecognizer, Text, View, useRootContext } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { ListScreen } from './ListScreen'

type Routes = { Home: undefined; Detail: undefined }
const Stack = createStackNavigator<Routes>()

let status = 'Detail not closed yet'
const listeners = new Set<() => void>()
function setStatus(next: string) {
  status = next
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function useStatus() {
  return useSyncExternalStore(subscribe, () => status)
}

function Button({ text, color, onTap }: { text: string; color: string; onTap: () => void }) {
  const gesture = useMemo(() => {
    const press = new LongPressGestureRecognizer()
    press.minimumPressDuration = 0
    press.onLongPress = ({ state }) => {
      if (state === GestureRecognizerState.Ended) onTap()
    }
    return press
  }, [onTap])
  return (
    <View
      layout={{ margin: 12, paddingHorizontal: 12, paddingVertical: 14 }}
      style={{ background: color, cornerRadius: 6 }}
      gestureRecognizers={[gesture]}
    >
      <Text>{text}</Text>
    </View>
  )
}

function HomeScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  const current = useStatus()
  return (
    <View layout={{ flex: 1, paddingTop: 24 }} style={{ background: '#8ce99a' }}>
      <Text>Home ready</Text>
      <Button text="Open detail" color="#ffffff" onTap={() => navigation.push('Detail')} />
      <Text>{current}</Text>
    </View>
  )
}

function DetailScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  const controller = useRootContext()
  useLayoutEffect(() => {
    setStatus('Detail mounted')
    return () => {
      setStatus(controller.isViewInWindow ? 'Detail unmounted in window' : 'Detail unmounted out of window')
    }
  }, [controller])
  const rows = Array.from({ length: 6 }, (_, index) => `Magenta row ${index + 1}`)
  return (
    <View layout={{ flex: 1 }} style={{ background: '#1c1c1c' }}>
      <Button text="Go back" color="#ffd43b" onTap={() => navigation.goBack()} />
      {rows.map((row) => (
        <View key={row} layout={{ height: 40, marginHorizontal: 12, marginVertical: 2, justifyContent: 'center', paddingHorizontal: 8 }} style={{ background: '#d6336c' }}>
          <Text>{row}</Text>
        </View>
      ))}
      <View layout={{ flex: 1 }}>
        <ListScreen />
      </View>
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Detail" component={DetailScreen} options={{ title: 'Detail' }} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
