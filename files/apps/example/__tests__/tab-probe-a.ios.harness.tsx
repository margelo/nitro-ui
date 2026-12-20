import { useLayoutEffect } from 'react'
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

async function expectShown(counter: { requests: number }) {
  await waitFor(() => expect(counter.requests).toBe(1), { timeout: 3000 })
}

async function run(searchRole: boolean) {
  const home = createScreen()
  const search = createScreen()
  const presses: string[] = []
  let navigation: TabNavigationProp<Routes> | undefined
  function Home() {
    const current = useNavigation<TabNavigationProp<Routes>>()
    useLayoutEffect(() => { navigation = current }, [current])
    return <home.Screen />
  }
  const options = searchRole ? { tabBarRole: 'search' as const } : {}
  await render(
    <NavigationContainer>
      <Tab.Navigator screenListeners={{ tabPress: (event: { target?: string }) => { presses.push((event.target ?? '?').split('-')[0] ?? '?') } }}>
        <Tab.Screen name="Home" component={Home} />
        <Tab.Screen name="Search" component={search.Screen} options={options} />
      </Tab.Navigator>
    </NavigationContainer>,
  )
  await expectShown(home.counter)
  navigation?.jumpTo('Search')
  await expectShown(search.counter)
  await wait(800)
  const afterForward = [...presses]
  navigation?.jumpTo('Home')
  await wait(800)
  console.log(`PROBE searchRole=${searchRole} afterForward=${JSON.stringify(afterForward)} afterBack=${JSON.stringify(presses)}`)
  expect(presses).toEqual([])
}

describe('probe A', () => {
  it('A1 jumpTo between plain tabs emits no tabPress', async () => { await run(false) }, 10000)
  it('A2 jumpTo to and from a search tab emits no tabPress', async () => { await run(true) }, 10000)
})
