// The bottom accessory of a tab navigator is a native view the tab bar shows with it: UIKit's bottom accessory
// on iOS 26 and later, and a view between the screens and the bar elsewhere.
import { useLayoutEffect } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Text, View, useRootContext, type ViewController } from 'nitro-ui-renderer'
import type { View as NativeView } from 'nitro-ui-renderer/hybrids'
import {
  NavigationContainer,
  createBottomTabNavigator,
  useNavigation,
  type BottomAccessoryProps,
  type TabNavigationProp,
  type TabsAccessoryPlacement,
} from 'nitro-ui-navigation'

type Routes = { Home: undefined; Other: undefined; Added: undefined }
const Tab = createBottomTabNavigator<Routes>()

const accessoryHeight = 40

/** The tabs under test, with what their screens and accessory report from the native side. */
function createTabs() {
  const state: {
    home: ViewController | undefined
    added: ViewController | undefined
    accessory: NativeView | null
    placements: TabsAccessoryPlacement[]
    navigation: TabNavigationProp<Routes> | undefined
  } = { home: undefined, added: undefined, accessory: null, placements: [], navigation: undefined }
  function Home() {
    const controller = useRootContext()
    const navigation = useNavigation<TabNavigationProp<Routes>>()
    useLayoutEffect(() => {
      state.home = controller
      state.navigation = navigation
    }, [controller, navigation])
    return <View layout={{ flex: 1 }} />
  }
  function Other() {
    return <View layout={{ flex: 1 }} />
  }
  function Added() {
    const controller = useRootContext()
    useLayoutEffect(() => {
      state.added = controller
    }, [controller])
    return <View layout={{ flex: 1 }} />
  }
  function Accessory({ placement }: BottomAccessoryProps) {
    useLayoutEffect(() => {
      state.placements.push(placement)
    }, [placement])
    return (
      <View ref={(view) => { state.accessory = view }} layout={{ flexGrow: 1, minHeight: accessoryHeight }}>
        <Text>Accessory</Text>
      </View>
    )
  }
  function renderAccessory({ placement }: BottomAccessoryProps) {
    return <Accessory placement={placement} />
  }
  function Tabs({ accessory, added }: { accessory: boolean; added: boolean }) {
    return (
      <NavigationContainer>
        <Tab.Navigator tabBarMinimizeBehavior="onScrollDown" bottomAccessory={accessory ? renderAccessory : undefined}>
          <Tab.Screen name="Home" component={Home} />
          <Tab.Screen name="Other" component={Other} />
          {added ? <Tab.Screen name="Added" component={Added} /> : null}
        </Tab.Navigator>
      </NavigationContainer>
    )
  }
  return { state: state, Tabs: Tabs }
}

function bottom(frame: { y: number; height: number }) {
  return frame.y + frame.height
}

/** Where the content of the Home tab ends: above the accessory on Android, and at its bottom safe area inset on iOS. */
function contentBottom(home: ViewController | undefined) {
  if (home === undefined) throw new Error('The Home screen did not render.')
  const frame = home.view.getFrameInWindow()
  return bottom(frame) - home.view.safeAreaInsets.bottom
}

async function expectAccessoryShown(state: ReturnType<typeof createTabs>['state']) {
  await waitFor(() => {
    const frame = state.accessory?.getFrameInWindow()
    expect(frame !== undefined && frame.width > 0 && frame.height >= accessoryHeight).toBe(true)
  }, { timeout: 3000 })
}

describe('tab navigator bottom accessory', () => {
  it('shows the accessory below the content of the tab', async () => {
    const { state, Tabs } = createTabs()
    await render(<Tabs accessory={true} added={false} />)
    await expectAccessoryShown(state)

    await waitFor(() => {
      const frame = state.accessory?.getFrameInWindow()
      // The content ends at the accessory or above it, and the accessory is inside the Home screen's window.
      expect(frame !== undefined && frame.y >= contentBottom(state.home) - 1).toBe(true)
    }, { timeout: 3000 })
    expect(state.placements).toEqual(['regular'])
  })

  it('gives the content its room back when the accessory is removed', async () => {
    const { state, Tabs } = createTabs()
    const screen = await render(<Tabs accessory={true} added={false} />)
    await expectAccessoryShown(state)
    let withAccessory = 0
    await waitFor(() => {
      withAccessory = contentBottom(state.home)
      const frame = state.accessory?.getFrameInWindow()
      expect(frame !== undefined && frame.y >= withAccessory - 1).toBe(true)
    }, { timeout: 3000 })

    await screen.rerender(<Tabs accessory={false} added={false} />)

    await waitFor(() => expect(contentBottom(state.home)).toBeGreaterThan(withAccessory + accessoryHeight / 2), { timeout: 3000 })
  })

  it('adds a tab after the accessory is shown', async () => {
    const { state, Tabs } = createTabs()
    const screen = await render(<Tabs accessory={true} added={false} />)
    await expectAccessoryShown(state)

    await screen.rerender(<Tabs accessory={true} added={true} />)
    state.navigation?.jumpTo('Added')

    await waitFor(() => {
      const frame = state.added?.view.getFrameInWindow()
      expect(frame !== undefined && frame.width > 0 && frame.height > 0).toBe(true)
    }, { timeout: 3000 })
    await expectAccessoryShown(state)
  })

  it('lays its content out at the size of the accessory', async () => {
    const { state, Tabs } = createTabs()
    await render(<Tabs accessory={true} added={false} />)
    await expectAccessoryShown(state)

    await waitFor(() => {
      const content = state.accessory?.getFrame()
      const accessory = state.accessory?.parent?.getFrame()
      expect(content !== undefined && accessory !== undefined && accessory.height > 0).toBe(true)
      expect(content?.width).toBe(accessory?.width)
      expect(content?.height).toBe(accessory?.height)
    }, { timeout: 3000 })
  })
})
