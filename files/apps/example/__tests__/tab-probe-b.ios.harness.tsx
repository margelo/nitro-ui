import { useLayoutEffect, useState } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Image, View } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import { NavigationContainer, createBottomTabNavigator, useNavigation, type TabNavigationProp } from 'nitro-ui-navigation'

type Routes = { Home: undefined; Search: undefined }
const Tab = createBottomTabNavigator<Routes>()

function wait(ms: number) { return new Promise<void>((r) => { setTimeout(r, ms) }) }

function createScreen() {
  const size = 8
  const image = ImageFactory.loadFromRawPixelData({ buffer: new Uint8Array(size * size * 4).fill(255).buffer, width: size, height: size, pixelFormat: 'BGRA' })
  const counter = { requests: 0 }
  const loader = new ImageLoader(async () => { counter.requests++; return image }, { allowCaching: false })
  function Screen() {
    return (<View layout={{ flex: 1 }}><Image image={loader} layout={{ width: 64, height: 64 }} /></View>)
  }
  return { counter: counter, Screen: Screen }
}

describe('probe B', () => {
  it('B removing the search role while the search tab is selected keeps the app alive', async () => {
    const home = createScreen()
    const search = createScreen()
    let navigation: TabNavigationProp<Routes> | undefined
    let setRole: ((role: 'search' | undefined) => void) | undefined
    function SearchScreen() {
      const current = useNavigation<TabNavigationProp<Routes>>()
      useLayoutEffect(() => { navigation = current }, [current])
      return <search.Screen />
    }
    function App() {
      const [role, setRoleState] = useState<'search' | undefined>('search')
      useLayoutEffect(() => { setRole = setRoleState }, [])
      const options = role === 'search' ? { tabBarRole: 'search' as const } : {}
      return (
        <NavigationContainer>
          <Tab.Navigator initialRouteName="Search">
            <Tab.Screen name="Home" component={home.Screen} />
            <Tab.Screen name="Search" component={SearchScreen} options={options} />
          </Tab.Navigator>
        </NavigationContainer>
      )
    }
    await render(<App />)
    await waitFor(() => expect(search.counter.requests).toBe(1), { timeout: 3000 })
    console.log('PROBE B step1 search shown; removing role')
    await wait(300)
    setRole?.(undefined)
    await wait(1500)
    console.log('PROBE B step2 alive after role removal')
    navigation?.jumpTo('Home')
    await waitFor(() => expect(home.counter.requests).toBe(1), { timeout: 3000 })
    console.log('PROBE B step3 home shown')
  }, 12000)
})
