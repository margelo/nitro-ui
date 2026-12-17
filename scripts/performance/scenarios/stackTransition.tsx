import { createRef, useLayoutEffect } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { createStackNavigator, NavigationContainer, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text, View, type ViewDefinitionMap } from 'nitro-ui-renderer'

type Routes = { Home: undefined; Details: undefined }
type TextRef = ViewDefinitionMap['Text']['view']

const Stack = createStackNavigator<Routes>()
const rounds = 8
// Longer than the 300 ms stack animation, so each push and Back starts after the one before has finished.
const settleMs = 400

function settle(): Promise<void> {
  const start = performance.now()
  return new Promise((resolve) => {
    function frame() {
      if (performance.now() - start >= settleMs) resolve()
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
}

export async function prepareStackSlideTransition() {
  const homeLabel = createRef<TextRef>()
  const detailsLabel = createRef<TextRef>()
  let navigation: StackNavigationProp<Routes> | undefined
  let detailsMounts = 0

  function Home() {
    const current = useNavigation<StackNavigationProp<Routes>>()
    useLayoutEffect(() => {
      navigation = current
    }, [current])
    return (
      <View layout={{ flex: 1, padding: 16 }}>
        <Text ref={homeLabel}>Stack home</Text>
      </View>
    )
  }

  function Details() {
    useLayoutEffect(() => {
      detailsMounts++
    }, [])
    return (
      <View layout={{ flex: 1, padding: 16 }}>
        <Text ref={detailsLabel}>Stack details</Text>
      </View>
    )
  }

  await render(
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ animation: 'slide_from_right' }}>
        <Stack.Screen name="Home" component={Home} />
        <Stack.Screen name="Details" component={Details} />
      </Stack.Navigator>
    </NavigationContainer>,
  )
  await settle()
  const stack = navigation
  if (stack === undefined) throw new Error('The stack did not render its first screen')
  const home = homeLabel.current
  if (home === null || home.parent === undefined) throw new Error('Missing the native home label')

  return {
    async run() {
      for (let round = 0; round < rounds; round++) {
        stack.navigate('Details')
        await settle()
        stack.goBack()
        await settle()
      }
    },
    verify() {
      expect(detailsMounts).toBe(rounds)
      expect(detailsLabel.current).toBe(null)
      expect(homeLabel.current).toBe(home)
      expect(home.text).toBe('Stack home')
      expect(stack.getState().routes.length).toBe(1)
    },
  }
}
