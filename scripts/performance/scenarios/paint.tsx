import { createBottomTabNavigator, createStackNavigator, NavigationContainer } from 'nitro-ui-navigation'
import { Text, View } from 'nitro-ui-renderer'
import homeIcon from '../assets/home.svg'

const Stack = createStackNavigator<{ Home: undefined }>()
const Tabs = createBottomTabNavigator<{ HomeTab: undefined; OtherTab: undefined }>()

function Content() {
  return (
    <View layout={{ flex: 1, padding: 16 }}>
      <Text>First screen</Text>
      <Text>Performance benchmark</Text>
    </View>
  )
}

function Home() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Home" component={Content} options={{ title: 'Paint benchmark' }} />
    </Stack.Navigator>
  )
}

export function PaintContent() {
  return (
    <NavigationContainer>
      <Tabs.Navigator>
        <Tabs.Screen name="HomeTab" component={Home} options={{ title: 'Home', tabBarIcon: homeIcon }} />
        <Tabs.Screen name="OtherTab" component={Content} options={{ title: 'Other', tabBarIcon: homeIcon }} />
      </Tabs.Navigator>
    </NavigationContainer>
  )
}
