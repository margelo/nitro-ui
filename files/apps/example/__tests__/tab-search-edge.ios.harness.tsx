// Review probes for the iOS 26+ UITab path: programmatic selection must not report a tab press,
// and a screen whose search role changes at runtime must stay selectable.
import { useLayoutEffect, useState } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Image, View } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import { NavigationContainer, createBottomTabNavigator, useNavigation, type TabNavigationProp } from 'nitro-ui-navigation'

type Routes = { Home: undefined; Search: undefined }
const Tab = createBottomTabNavigator<Routes>()

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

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

describe('search tab edge cases', () => {
  it('does not emit tabPress for jumpTo to and from the search tab', async () => {
    const home = createScreen()
    const search = createScreen()
    const presses: string[] = []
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
        <Tab.Navigator screenListeners={{ tabPress: (event: { target?: string }) => { presses.push(event.target ?? '?') } }}>
          <Tab.Screen name="Home" component={Home} />
          <Tab.Screen name="Search" component={search.Screen} options={{ tabBarRole: 'search' }} />
        </Tab.Navigator>
      </NavigationContainer>,
    )
    await expectShown(home.counter)
    navigation?.jumpTo('Search')
    await expectShown(search.counter)
    await wait(1000)
    navigation?.jumpTo('Home')
    await wait(1000)
    console.log(`PROBE presses after jumpTo: ${JSON.stringify(presses)}`)
    expect(presses).toEqual([])
  }, 10000)

  it('opens a tab whose search role is set after mounting', async () => {
    const home = createScreen()
    const search = createScreen()
    let navigation: TabNavigationProp<Routes> | undefined
    let setRole: ((role: 'search' | undefined) => void) | undefined
    function Home() {
      const current = useNavigation<TabNavigationProp<Routes>>()
      useLayoutEffect(() => {
        navigation = current
      }, [current])
      return <home.Screen />
    }
    function App() {
      const [role, setRoleState] = useState<'search' | undefined>(undefined)
      useLayoutEffect(() => {
        setRole = setRoleState
      }, [])
      const options = role === 'search' ? { tabBarRole: 'search' as const } : {}
      return (
        <NavigationContainer>
          <Tab.Navigator>
            <Tab.Screen name="Home" component={Home} />
            <Tab.Screen name="Search" component={search.Screen} options={options} />
          </Tab.Navigator>
        </NavigationContainer>
      )
    }
    await render(<App />)
    await expectShown(home.counter)
    setRole?.('search')
    await wait(1000)
    expect(search.counter.requests).toBe(0)
    navigation?.jumpTo('Search')
    await expectShown(search.counter)
  }, 10000)

  it('can leave the search tab after its role is removed while selected', async () => {
    const home = createScreen()
    const search = createScreen()
    const presses: string[] = []
    let navigation: TabNavigationProp<Routes> | undefined
    let setRole: ((role: 'search' | undefined) => void) | undefined
    function SearchScreen() {
      const current = useNavigation<TabNavigationProp<Routes>>()
      useLayoutEffect(() => {
        navigation = current
      }, [current])
      return <search.Screen />
    }
    function App() {
      const [role, setRoleState] = useState<'search' | undefined>('search')
      useLayoutEffect(() => {
        setRole = setRoleState
      }, [])
      const options = role === 'search' ? { tabBarRole: 'search' as const } : {}
      return (
        <NavigationContainer>
          <Tab.Navigator initialRouteName="Search" screenListeners={{ tabPress: (event: { target?: string }) => { presses.push(event.target ?? '?') } }}>
            <Tab.Screen name="Home" component={home.Screen} />
            <Tab.Screen name="Search" component={SearchScreen} options={options} />
          </Tab.Navigator>
        </NavigationContainer>
      )
    }
    await render(<App />)
    await expectShown(search.counter)
    setRole?.(undefined)
    await wait(1000)
    expect(home.counter.requests).toBe(0)
    navigation?.jumpTo('Home')
    await expectShown(home.counter)
    await wait(500)
    console.log(`PROBE presses after role removal: ${JSON.stringify(presses)}`)
    expect(presses).toEqual([])
  }, 10000)
})
