// From iOS 26 the tab navigator shows its screens as UIKit tabs so a search tab can sit apart from the bar.
// Selecting a route must still show its screen, also when the route is the search tab. See margelo/nitro-ui#1548.
import { useLayoutEffect } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Image, View } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import { NavigationContainer, createBottomTabNavigator, useNavigation, type TabNavigationProp } from 'nitro-ui-navigation'

type Routes = { Home: undefined; Search: undefined }
const Tab = createBottomTabNavigator<Routes>()

/** A screen whose image is requested once the screen is in the window, which only the selected tab is. */
function createScreen() {
  const size = 8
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
  function Screen() {
    return (
      <View layout={{ flex: 1 }}>
        <Image image={loader} layout={{ width: 64, height: 64 }} />
      </View>
    )
  }
  return { counter: counter, Screen: Screen }
}

async function expectShown(counter: { requests: number }) {
  await waitFor(() => expect(counter.requests).toBe(1), { timeout: 3000 })
}

describe('search tab', () => {
  it('opens when selected', async () => {
    const home = createScreen()
    const search = createScreen()
    let navigation: TabNavigationProp<Routes> | undefined
    function Home() {
      const current = useNavigation<TabNavigationProp<Routes>>()
      useLayoutEffect(() => {
        navigation = current
      }, [current])
      return <home.Screen />
    }
    await render(
      <NavigationContainer>
        <Tab.Navigator>
          <Tab.Screen name="Home" component={Home} />
          <Tab.Screen name="Search" component={search.Screen} options={{ tabBarRole: 'search' }} />
        </Tab.Navigator>
      </NavigationContainer>,
    )
    await expectShown(home.counter)
    expect(search.counter.requests).toBe(0)

    navigation?.jumpTo('Search')

    await expectShown(search.counter)
  }, 10000)

  it('opens as the initial route', async () => {
    const home = createScreen()
    const search = createScreen()
    await render(
      <NavigationContainer>
        <Tab.Navigator initialRouteName="Search">
          <Tab.Screen name="Home" component={home.Screen} options={{ lazy: false }} />
          <Tab.Screen name="Search" component={search.Screen} options={{ tabBarRole: 'search' }} />
        </Tab.Navigator>
      </NavigationContainer>,
    )

    await expectShown(search.counter)
    expect(home.counter.requests).toBe(0)
  }, 10000)
})
