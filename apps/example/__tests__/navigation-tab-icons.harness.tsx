// A tab shows `tabBarSelectedIcon` while it is selected. The native tab bar asks an icon's loader for its
// image, so a loader that is never asked is an icon the bar does not show.
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { View } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import { NavigationContainer, createBottomTabNavigator } from 'nitro-ui-navigation'

type Routes = { Home: undefined; Other: undefined }
const Tab = createBottomTabNavigator<Routes>()

function Screen() {
  return <View layout={{ flex: 1 }} />
}

/** A loader that does not cache, so every request from the tab bar reaches `load` and is counted. */
function createCountingLoader() {
  const size = 24
  const image = ImageFactory.loadFromRawPixelData({
    buffer: new Uint8Array(size * size * 4).fill(255).buffer,
    width: size,
    height: size,
    pixelFormat: 'BGRA',
  })
  const counter = { requests: 0 }
  const loader = new ImageLoader(async () => {
    counter.requests++
    return image
  }, { allowCaching: false })
  return { counter: counter, loader: loader }
}

describe('tab bar icons', () => {
  it('loads the selected icon next to the icon', async () => {
    const icon = createCountingLoader()
    const selectedIcon = createCountingLoader()
    await render(
      <NavigationContainer>
        <Tab.Navigator>
          <Tab.Screen name="Home" component={Screen} options={{ tabBarIcon: icon.loader, tabBarSelectedIcon: selectedIcon.loader }} />
          <Tab.Screen name="Other" component={Screen} />
        </Tab.Navigator>
      </NavigationContainer>,
    )

    await waitFor(() => expect(selectedIcon.counter.requests).toBe(1), { timeout: 3000 })
    expect(icon.counter.requests).toBe(1)
  })

  it('loads a selected icon that replaces another', async () => {
    const first = createCountingLoader()
    const second = createCountingLoader()
    function Tabs({ selectedIcon }: { selectedIcon: ImageLoader }) {
      return (
        <NavigationContainer>
          <Tab.Navigator>
            <Tab.Screen name="Home" component={Screen} options={{ tabBarSelectedIcon: selectedIcon }} />
            <Tab.Screen name="Other" component={Screen} />
          </Tab.Navigator>
        </NavigationContainer>
      )
    }
    const screen = await render(<Tabs selectedIcon={first.loader} />)
    await waitFor(() => expect(first.counter.requests).toBe(1), { timeout: 3000 })

    await screen.rerender(<Tabs selectedIcon={second.loader} />)

    await waitFor(() => expect(second.counter.requests).toBe(1), { timeout: 3000 })
    expect(first.counter.requests).toBe(1)
  })
})
