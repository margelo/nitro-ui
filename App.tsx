import { useLayoutEffect, useMemo } from 'react'
import { GestureRecognizerState, LongPressGestureRecognizer, View } from 'nitro-ui-renderer'
import { createStackNavigator, NavigationContainer, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'
import { ListScreen } from './ListScreen'

type Routes = { Home: undefined; ListDetail: undefined }
const Stack = createStackNavigator<Routes>()

function Button({ text, color, onTap }: { text: string; color: string; onTap: () => void }) {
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
      layout={{ paddingHorizontal: 16, paddingVertical: 14, margin: 12 }}
      style={{ background: color, cornerRadius: 6 }}
      gestureRecognizers={[press]}
    >
      {text}
    </Text>
  )
}

function HomeScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  return (
    <View layout={{ flex: 1, paddingTop: 24 }} style={{ background: '#1db954' }}>
      <Text layout={{ margin: 12 }}>Home ready</Text>
      <Button text="Open list" color="#ffffff" onTap={() => navigation.push('ListDetail')} />
    </View>
  )
}

function ListDetailScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  return (
    <View layout={{ flex: 1 }} style={{ background: '#ffffff' }}>
      <View style={{ background: '#e5484d' }}>
        <Button text="Go back" color="#ffd60a" onTap={() => navigation.goBack()} />
      </View>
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
        <Stack.Screen name="ListDetail" component={ListDetailScreen} options={{ title: 'Native List' }} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
