import { useLayoutEffect } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { Text, View, useRootContext } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'

type Routes = { Home: undefined; Detail: { depth: number } }
type Controller = ReturnType<typeof useRootContext>

type ShownScreen = {
  controller: Controller
  navigation: StackNavigationProp<Routes>
  isMounted: boolean
  onUnmount: (() => void) | undefined
}

const DEPTH = 8
const ROWS = 48
const Stack = createStackNavigator<Routes>()

function rowsOf(name: string) {
  return Array.from({ length: ROWS }, (_, index) => `${name} row ${index}`)
}

function createScreens() {
  const shown = new Map<string, ShownScreen>()
  function Recorded({ name }: { name: string }) {
    const controller = useRootContext()
    const navigation = useNavigation<StackNavigationProp<Routes>>()
    useLayoutEffect(() => {
      const screen: ShownScreen = { controller: controller, navigation: navigation, isMounted: true, onUnmount: undefined }
      shown.set(name, screen)
      return () => {
        screen.isMounted = false
        screen.onUnmount?.()
      }
    }, [controller, navigation, name])
    return (
      <View layout={{ flex: 1 }}>
        {rowsOf(name).map((row) => (
          <View key={row} layout={{ height: 24, paddingHorizontal: 16, justifyContent: 'center' }}>
            <Text fontSize={14} numberOfLines={1}>{row}</Text>
          </View>
        ))}
      </View>
    )
  }
  return {
    shown: shown,
    Home: () => <Recorded name="Home" />,
    Detail: ({ route }: { route: { params: Routes['Detail'] } }) => <Recorded name={`Detail ${route.params.depth}`} />,
  }
}

function leftWindow(controller: Controller): Promise<void> {
  return new Promise((resolve) => {
    if (!controller.isViewInWindow) {
      resolve()
      return
    }
    const subscription = controller.addOnViewRemovedFromWindowListener(() => {
      subscription.remove()
      resolve()
    })
  })
}

function unmounted(screen: ShownScreen): Promise<void> {
  return new Promise((resolve) => {
    if (!screen.isMounted) {
      resolve()
      return
    }
    screen.onUnmount = resolve
  })
}

function shownScreen(shown: Map<string, ShownScreen>, name: string): ShownScreen {
  const screen = shown.get(name)
  if (screen === undefined) throw new Error(`Did not mount ${name}`)
  return screen
}

/**
 * Pops 8 screens of 48 rows each off a stack, one `goBack` at a time. Each pop ends once the screen's view has left the
 * window and React has unmounted the screen, so the measured work covers the whole exit, whichever happens first.
 */
export async function prepareStackPop() {
  const screens = createScreens()
  const details = Array.from({ length: DEPTH }, (_, index) => ({ name: 'Detail' as const, params: { depth: index + 1 } }))
  await render(
    <NavigationContainer initialState={{ index: DEPTH, routes: [{ name: 'Home' }, ...details] }}>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={screens.Home} />
        <Stack.Screen name="Detail" component={screens.Detail} />
      </Stack.Navigator>
    </NavigationContainer>,
  )
  const top = `Detail ${DEPTH}`
  await waitFor(() => expect(screens.shown.get(top)?.controller.isViewInWindow).toBe(true), { timeout: 5000 })
  const popped = Array.from({ length: DEPTH }, (_, index) => shownScreen(screens.shown, `Detail ${DEPTH - index}`))

  return {
    async run() {
      for (const screen of popped) {
        // Both are observed before the pop, while the screen is mounted and its view is in the window.
        const exited = Promise.all([leftWindow(screen.controller), unmounted(screen)])
        screen.navigation.goBack()
        await exited
      }
    },
    verify() {
      for (const screen of popped) {
        expect(screen.isMounted).toBe(false)
        expect(screen.controller.isViewInWindow).toBe(false)
      }
      const home = shownScreen(screens.shown, 'Home')
      expect(home.isMounted).toBe(true)
      expect(home.controller.isViewInWindow).toBe(true)
      expect(home.navigation.getState()?.routes.map((route) => route.name)).toEqual(['Home'])
    },
  }
}
