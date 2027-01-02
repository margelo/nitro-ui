import { useLayoutEffect, useMemo } from 'react'
import { View, TapGestureRecognizer } from 'nitro-ui-renderer'
import { createBottomTabNavigator, createStackNavigator, NavigationContainer, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'

type FeedRoutes = { Start: undefined; Detail: undefined }
const FeedStack = createStackNavigator<FeedRoutes>()
const Tab = createBottomTabNavigator<{ Feed: undefined; Other: undefined }>()

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const gestures = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onPress
    return [gesture]
  }, [onPress])
  return <Text layout={{ padding: 24 }} gestureRecognizers={gestures}>{title}</Text>
}

function StartScreen() {
  const navigation = useNavigation<StackNavigationProp<FeedRoutes>>()
  return (
    <View layout={{ flex: 1, padding: 40 }}>
      <Text layout={{ padding: 16 }}>Start body</Text>
      <Button title="Open detail" onPress={() => navigation.push('Detail')} />
    </View>
  )
}

function DetailScreen() {
  return <View layout={{ flex: 1, padding: 40 }}><Text layout={{ padding: 16 }}>Detail body</Text></View>
}

function FeedTab() {
  return (
    <FeedStack.Navigator>
      <FeedStack.Screen name="Start" component={StartScreen} options={{ title: 'Start page' }} />
      <FeedStack.Screen name="Detail" component={DetailScreen} options={{ title: 'Detail page' }} />
    </FeedStack.Navigator>
  )
}

function OtherTab() {
  return <View layout={{ flex: 1, padding: 40 }}><Text>Other body</Text></View>
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen name="Feed" component={FeedTab} />
        <Tab.Screen name="Other" component={OtherTab} />
      </Tab.Navigator>
    </NavigationContainer>
  )
}
