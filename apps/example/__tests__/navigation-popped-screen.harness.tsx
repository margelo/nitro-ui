// A popped screen used to unmount as soon as its route left the navigation state, while its view was still
// animating out of the window. Its list rows and images went blank for the whole animation.
import { useLayoutEffect } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Text, View, useRootContext } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'

type Routes = { Home: undefined; First: undefined; Second: undefined }
const Stack = createStackNavigator<Routes>()

type ScreenRecord = {
  /** The screen's native view controller, which stays the same until the screen unmounts. */
  controller: ReturnType<typeof useRootContext>
  isMounted: boolean
  isInWindow: () => boolean
  wasInWindowAtUnmount: boolean | undefined
  navigation: StackNavigationProp<Routes>
}

function createScreens() {
  const records = new Map<string, ScreenRecord>()
  function Recorded({ name }: { name: string }) {
    const controller = useRootContext()
    const navigation = useNavigation<StackNavigationProp<Routes>>()
    useLayoutEffect(() => {
      const record: ScreenRecord = {
        controller: controller,
        isMounted: true,
        isInWindow: () => controller.isViewInWindow,
        wasInWindowAtUnmount: undefined,
        navigation: navigation,
      }
      records.set(name, record)
      return () => {
        record.isMounted = false
        record.wasInWindowAtUnmount = controller.isViewInWindow
      }
    }, [controller, navigation, name])
    return <View layout={{ flex: 1 }}><Text>{name}</Text></View>
  }
  return {
    records: records,
    Home: () => <Recorded name="Home" />,
    First: () => <Recorded name="First" />,
    Second: () => <Recorded name="Second" />,
  }
}

async function renderStack(routes: (keyof Routes)[]) {
  const screens = createScreens()
  await render(
    <NavigationContainer initialState={{ index: routes.length - 1, routes: routes.map((name) => ({ name: name })) }}>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={screens.Home} />
        <Stack.Screen name="First" component={screens.First} />
        <Stack.Screen name="Second" component={screens.Second} />
      </Stack.Navigator>
    </NavigationContainer>,
  )
  const top = routes.at(-1) ?? 'Home'
  await waitFor(() => expect(screens.records.get(top)?.isInWindow()).toBe(true), { timeout: 3000 })
  return screens
}

async function expectUnmountedOutOfWindow(record: ScreenRecord | undefined) {
  await waitFor(() => expect(record?.isMounted).toBe(false), { timeout: 3000 })
  expect(record?.wasInWindowAtUnmount).toBe(false)
}

describe('popped stack screen', () => {
  it('stays mounted until its view has left the window', async () => {
    const screens = await renderStack(['Home', 'First'])
    const first = screens.records.get('First')
    first?.navigation.goBack()
    await expectUnmountedOutOfWindow(first)
  })

  it('unmounts every screen of a multi-screen pop once out of the window', async () => {
    const screens = await renderStack(['Home', 'First', 'Second'])
    const first = screens.records.get('First')
    const second = screens.records.get('Second')
    second?.navigation.popToTop()
    await expectUnmountedOutOfWindow(second)
    await expectUnmountedOutOfWindow(first)
    expect(screens.records.get('Home')?.isMounted).toBe(true)
  })

  it('stays mounted when another screen is pushed while it leaves', async () => {
    const screens = await renderStack(['Home', 'First'])
    const home = screens.records.get('Home')
    const first = screens.records.get('First')
    first?.navigation.goBack()
    await waitFor(() => expect(home?.navigation.getState().routes.length).toBe(1))
    expect(first?.isInWindow()).toBe(true)
    home?.navigation.navigate('Second')
    await expectUnmountedOutOfWindow(first)
    await waitFor(() => expect(screens.records.get('Second')?.isInWindow()).toBe(true), { timeout: 3000 })
  })

  it('shows a leaving screen again when its route comes back', async () => {
    const screens = await renderStack(['Home', 'First'])
    const home = screens.records.get('Home')
    const first = screens.records.get('First')
    const withFirst = home?.navigation.getState()
    first?.navigation.goBack()
    await waitFor(() => expect(home?.navigation.getState().routes.length).toBe(1))
    expect(first?.isInWindow()).toBe(true)
    if (withFirst !== undefined) home?.navigation.reset(withFirst)
    await waitFor(() => expect(home?.navigation.getState().routes.length).toBe(2))
    // Well past the exit animation, the same screen is on top again. The reset gives it a new navigation object, so
    // the test records it again, with the same controller.
    await new Promise<void>((resolve) => { setTimeout(resolve, 1500) })
    const shown = screens.records.get('First')
    expect(shown?.controller).toBe(first?.controller)
    expect(shown?.isMounted).toBe(true)
    expect(shown?.isInWindow()).toBe(true)
  })
})
