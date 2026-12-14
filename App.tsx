import { useLayoutEffect, useMemo } from 'react'
import { View, LongPressGestureRecognizer, GestureRecognizerState } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'
import { ListScreen } from './ListScreen'

type Routes = { Home: undefined; ListHost: undefined }
const Stack = createStackNavigator<Routes>()

function Button({ text, onTap }: { text: string; onTap: () => void }) {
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
      layout={{ paddingHorizontal: 16, paddingVertical: 14, margin: 10 }}
      style={{ background: '#dddddd', cornerRadius: 6 }}
      gestureRecognizers={[press]}
    >
      {text}
    </Text>
  )
}

function Home() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  return (
    <View layout={{ flex: 1, padding: 20 }} style={{ background: '#3b82f6' }}>
      <Text>Home ready</Text>
      <Button text="Open list" onTap={() => navigation.push('ListHost')} />
    </View>
  )
}

function ListHost() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  return (
    <View layout={{ flex: 1 }} style={{ background: '#ff4fd8' }}>
      <Button text="Go back" onTap={() => navigation.goBack()} />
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
        <Stack.Screen name="Home" component={Home} options={{ title: 'Home' }} />
        <Stack.Screen name="ListHost" component={ListHost} options={{ title: 'List under test' }} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
