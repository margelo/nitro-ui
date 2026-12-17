import { useLayoutEffect, useMemo } from 'react'
import { GestureRecognizerState, LongPressGestureRecognizer, ScrollView, ScrollViewContent, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'

type Routes = { Home: undefined; First: undefined; Second: undefined }
const Stack = createStackNavigator<Routes>()
let homeNavigation: StackNavigationProp<Routes> | undefined

function Button({ title, onTap }: { title: string; onTap: () => void }) {
  const press = useMemo(() => {
    const gesture = new LongPressGestureRecognizer()
    gesture.minimumPressDuration = 0
    gesture.onLongPress = ({ state }) => {
      if (state === GestureRecognizerState.Ended) onTap()
    }
    return gesture
  }, [onTap])
  return (
    <Text gestureRecognizers={[press]} layout={{ padding: 14, margin: 10 }}
      style={{ background: '#ffffff', cornerRadius: 6 }} color="black" fontSize={18}>{title}</Text>
  )
}

function HomeScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  const insets = useSafeAreaInsets()
  useLayoutEffect(() => {
    homeNavigation = navigation
  }, [navigation])
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 60 }} style={{ background: '#1a9e3a' }}>
      <Text color="white" fontSize={22}>HOME SCREEN</Text>
      <Button title="Open First" onTap={() => navigation.push('First')} />
    </View>
  )
}

function FirstScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  const insets = useSafeAreaInsets()
  const rows = Array.from({ length: 14 }, (_, i) => i + 1)
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 60 }} style={{ background: '#d1202f' }}>
      <Button title="Pop and push" onTap={() => {
        navigation.goBack()
        setTimeout(() => { homeNavigation?.navigate('Second') }, 120)
      }} />
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {rows.map((n) => (
            <View key={n} layout={{ height: 56, margin: 6, justifyContent: 'center', paddingHorizontal: 12 }} style={{ background: '#ffd400' }}>
              <Text color="black" fontSize={20}>{`FIRST ROW ${n}`}</Text>
            </View>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}

function SecondScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 60 }} style={{ background: '#1f4fd1' }}>
      <Text color="white" fontSize={24}>SECOND READY</Text>
      <Button title="Back to Home" onTap={() => navigation.goBack()} />
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="First" component={FirstScreen} />
        <Stack.Screen name="Second" component={SecondScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
