import { useLayoutEffect, useMemo } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer } from 'nitro-ui-renderer'
import { createBottomTabNavigator, createStackNavigator, NavigationContainer, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'

type FeedRoutes = { Start: undefined; Detail: undefined }
const FeedStack = createStackNavigator<FeedRoutes>()
const Tab = createBottomTabNavigator<{ Feed: undefined; Other: undefined }>()
const rows = Array.from({ length: 80 }, (_, index) => `Row number ${index + 1}`)

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const gestures = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onPress
    return [gesture]
  }, [onPress])
  return <Text layout={{ padding: 16 }} gestureRecognizers={gestures}>{title}</Text>
}

function StartScreen() {
  const navigation = useNavigation<StackNavigationProp<FeedRoutes>>()
  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent>
        <Text layout={{ padding: 16 }}>Top marker</Text>
        <Button title="Open detail" onPress={() => navigation.push('Detail')} />
        {rows.map((row) => <Text key={row} layout={{ padding: 16 }}>{row}</Text>)}
        <Text layout={{ padding: 16 }}>Bottom marker</Text>
      </ScrollViewContent>
    </ScrollView>
  )
}

function DetailScreen() {
  return <Text layout={{ padding: 40 }}>Detail body</Text>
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
  return <Text layout={{ padding: 40 }}>Other body</Text>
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
