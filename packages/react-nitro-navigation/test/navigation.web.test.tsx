import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { afterEach, describe, expect, test } from 'bun:test'

if (typeof document === 'undefined') GlobalRegistrator.register({ url: 'http://localhost:8081/', width: 390, height: 844 })
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const { act, useEffect, useState } = await import('react')
const { createRoot } = await import('react-dom/client')
const { TapGestureRecognizer, Text, View, ViewControllerContext } = await import('react-nitro-renderer')
const { ViewController } = await import('react-nitro-renderer/web')
const { createBottomTabNavigator, createStackNavigator, NavigationContainer, SharedElement, useNavigation } = await import('../src/index.web')
const { RootLayoutContext } = await import('../../react-nitro-renderer/src/contexts/RootLayoutContext')

type Routes = { Home: undefined; Details: { id: number } }
const Stack = createStackNavigator<Routes>()
const Tabs = createBottomTabNavigator<{ First: undefined; Second: undefined }>()

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function entry(): { index: unknown; session: unknown } {
  const state: unknown = history.state
  if (typeof state !== 'object' || state === null) return { index: undefined, session: undefined }
  return {
    index: 'reactNitro' in state ? state.reactNitro : undefined,
    session: 'reactNitroSession' in state ? state.reactNitroSession : undefined,
  }
}
let cleanup: (() => Promise<void>) | undefined

afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

async function mount(element: React.ReactNode) {
  const controller = new ViewController()
  document.body.append(controller.view.element)
  const root = createRoot(controller.view.element)
  await act(async () => root.render(
    <ViewControllerContext value={controller}>
      <RootLayoutContext value={() => {}}>{element}</RootLayoutContext>
    </ViewControllerContext>,
  ))
  cleanup = async () => {
    await act(async () => root.unmount())
    controller.view.element.remove()
  }
  return controller.view.element
}

function visibleScreens(host: HTMLElement): string[] {
  return [...host.querySelectorAll('.rn-screen')].filter((screen) => screen.getAttribute('aria-hidden') !== 'true').map((screen) => screen.textContent ?? '')
}

function tap(label: string) {
  const target = [...document.querySelectorAll('[role=button]')].find((element) => element.textContent === label)
  if (target === undefined) throw new Error(`No button ${label}`)
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
}

function Home() {
  const navigation = useNavigation<{ navigate: (name: 'Details', params: { id: number }) => void }>()
  const [count, setCount] = useState(0)
  return (
    <View>
      <Text>{`Home ${count}`}</Text>
      <Text gestureRecognizers={() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = () => setCount((value) => value + 1)
        return [gesture]
      }}>Increment</Text>
      <Text gestureRecognizers={() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = () => navigation.navigate('Details', { id: 7 })
        return [gesture]
      }}>Open</Text>
    </View>
  )
}

function Details({ route }: { route: { params: { id: number } } }) {
  return <Text>{`Details ${route.params.id}`}</Text>
}

describe('stack navigator on the web', () => {
  test('pushes screens with a header, keeps earlier screens mounted, and pops back', async () => {
    const host = await mount(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={Home} />
          <Stack.Screen name="Details" component={Details} options={{ title: 'Detail screen' }} />
        </Stack.Navigator>
      </NavigationContainer>,
    )
    expect(host.querySelector('[role=heading]')?.textContent).toBe('Home')
    await act(async () => tap('Increment'))
    await act(async () => tap('Open'))
    expect(visibleScreens(host)).toEqual(['Details 7'])
    expect(host.querySelector('[role=heading]')?.textContent).toBe('Detail screen')
    expect(host.querySelectorAll('.rn-screen').length).toBe(2)
    await act(async () => wait(10))
    expect(document.title).toBe('Detail screen')
    expect(location.hash).toBe('#/Home/Details')
    const back = host.querySelector<HTMLButtonElement>('button[aria-label="Back to Home"]')
    expect(back === null).toBe(false)
    back?.focus()
    await act(async () => back?.click())
    expect(visibleScreens(host)).toEqual(['Home 1IncrementOpen'])
    expect(document.activeElement?.classList.contains('rn-screen')).toBe(true)
    expect(document.activeElement?.textContent).toBe('Home 1IncrementOpen')
  })

  test('pops on browser Back, ignores in-page anchors, and stays put on Forward', async () => {
    const host = await mount(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={Home} />
          <Stack.Screen name="Details" component={Details} />
        </Stack.Navigator>
      </NavigationContainer>,
    )
    await act(async () => tap('Open'))
    expect(visibleScreens(host)).toEqual(['Details 7'])
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
      await wait(10)
    })
    expect(visibleScreens(host)).toEqual(['Details 7'])
    await act(async () => {
      history.back()
      await wait(10)
    })
    expect(visibleScreens(host)[0]?.startsWith('Home')).toBe(true)
    const home = entry().index
    await act(async () => {
      history.forward()
      await wait(10)
    })
    expect(entry().index).toBe(home)
    expect(visibleScreens(host)[0]?.startsWith('Home')).toBe(true)
  })

  test('drops the entries of a nested stack when its parent screen pops', async () => {
    const Outer = createStackNavigator<{ Start: undefined; Flow: undefined }>()
    const Inner = createStackNavigator<{ Step1: undefined; Step2: undefined }>()
    let outer: { navigate: (name: 'Flow') => void } | undefined
    let inner: { navigate: (name: 'Step2') => void } | undefined
    let done: { getParent: () => { goBack: () => void } | undefined } | undefined
    function Start() {
      outer = useNavigation<{ navigate: (name: 'Flow') => void }>()
      return <Text>Start</Text>
    }
    function Step1() {
      inner = useNavigation<{ navigate: (name: 'Step2') => void }>()
      return <Text>Step 1</Text>
    }
    function Step2() {
      done = useNavigation<{ getParent: () => { goBack: () => void } | undefined }>()
      return <Text>Step 2</Text>
    }
    function Flow() {
      return (
        <Inner.Navigator>
          <Inner.Screen name="Step1" component={Step1} />
          <Inner.Screen name="Step2" component={Step2} />
        </Inner.Navigator>
      )
    }
    const host = await mount(
      <NavigationContainer>
        <Outer.Navigator>
          <Outer.Screen name="Start" component={Start} />
          <Outer.Screen name="Flow" component={Flow} />
        </Outer.Navigator>
      </NavigationContainer>,
    )
    const start = entry()
    await act(async () => outer?.navigate('Flow'))
    await act(async () => inner?.navigate('Step2'))
    expect(entry().index).toBe(Number(start.index) + 2)
    await act(async () => done?.getParent()?.goBack())
    expect(visibleScreens(host)).toEqual(['Start'])
    expect(entry().index).toBe(start.index)
    await act(async () => outer?.navigate('Flow'))
    expect(entry().index).toBe(Number(start.index) + 1)
    await act(async () => {
      history.back()
      await wait(10)
    })
    expect(visibleScreens(host)).toEqual(['Start'])
    expect(entry().index).toBe(start.index)
  })

  test('ignores Back for a stack that is already at its root and keeps recording pushes', async () => {
    const Inner = createStackNavigator<{ Feed: undefined; Post: undefined }>()
    let feed: { navigate: (name: 'Post') => void } | undefined
    let post: { goBack: () => void } | undefined
    function Feed() {
      feed = useNavigation<{ navigate: (name: 'Post') => void }>()
      return <Text>Feed</Text>
    }
    function Post() {
      post = useNavigation<{ goBack: () => void }>()
      return <Text>Post</Text>
    }
    function FeedTab() {
      return (
        <Inner.Navigator>
          <Inner.Screen name="Feed" component={Feed} />
          <Inner.Screen name="Post" component={Post} />
        </Inner.Navigator>
      )
    }
    const host = await mount(
      <NavigationContainer>
        <Tabs.Navigator>
          <Tabs.Screen name="First" component={FeedTab} />
          <Tabs.Screen name="Second" component={First} />
        </Tabs.Navigator>
      </NavigationContainer>,
    )
    const start = Number(entry().index)
    await act(async () => feed?.navigate('Post'))
    expect(entry().index).toBe(start + 1)
    const tabs = [...host.querySelectorAll('[role=tab]')]
    await act(async () => tabs[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    // Popped while its tab is in the background, so the history entry stays.
    await act(async () => post?.goBack())
    await act(async () => history.back())
    expect(entry().index).toBe(start)
    await act(async () => tabs[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    await act(async () => feed?.navigate('Post'))
    expect(visibleScreens(host)).toContain('Post')
    expect(entry().index).toBe(start + 1)
  })

  test('flies the shared element back when popping', async () => {
    const flights: string[] = []
    const animate = Reflect.get(Element.prototype, 'animate')
    const rect = Element.prototype.getBoundingClientRect
    Reflect.set(Element.prototype, 'animate', function (this: Element, keyframes: Keyframe[]) {
      const transform = keyframes[0]?.transform
      if (typeof transform === 'string' && transform.includes('scale(')) flights.push(this.textContent ?? '')
      return { finished: new Promise(() => {}) }
    })
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return this.textContent === 'Large' ? new DOMRect(0, 100, 200, 200) : new DOMRect(10, 10, 50, 50)
    }
    try {
      const Shared = createStackNavigator<{ List: undefined; Photo: undefined }>()
      let navigation: { navigate: (name: 'Photo') => void; goBack: () => void } | undefined
      function List() {
        return <SharedElement id="photo"><Text>Small</Text></SharedElement>
      }
      function Photo() {
        navigation = useNavigation<{ navigate: (name: 'Photo') => void; goBack: () => void }>()
        return <SharedElement id="photo"><Text>Large</Text></SharedElement>
      }
      function Opener() {
        navigation = useNavigation<{ navigate: (name: 'Photo') => void; goBack: () => void }>()
        return <List />
      }
      await mount(
        <NavigationContainer>
          <Shared.Navigator>
            <Shared.Screen name="List" component={Opener} />
            <Shared.Screen name="Photo" component={Photo} options={{ sharedElementId: 'photo' }} />
          </Shared.Navigator>
        </NavigationContainer>,
      )
      await act(async () => navigation?.navigate('Photo'))
      expect(flights).toEqual(['Large'])
      await act(async () => navigation?.goBack())
      expect(flights).toEqual(['Large', 'Small'])
    } finally {
      Reflect.set(Element.prototype, 'animate', animate)
      Element.prototype.getBoundingClientRect = rect
    }
  })

  test('records the next push after a pop from history that a screen prevented', async () => {
    const Guarded = createStackNavigator<{ List: undefined; Draft: undefined; Done: undefined }>()
    let list: { navigate: (name: 'Draft') => void } | undefined
    let draft: { navigate: (name: 'Done') => void } | undefined
    function List() {
      list = useNavigation<{ navigate: (name: 'Draft') => void }>()
      return <Text>List</Text>
    }
    function Draft() {
      const navigation = useNavigation<{
        navigate: (name: 'Done') => void
        addListener: (type: 'beforeRemove', callback: (event: { preventDefault: () => void }) => void) => () => void
      }>()
      draft = navigation
      useEffect(() => navigation.addListener('beforeRemove', (event) => event.preventDefault()), [navigation])
      return <Text>Draft</Text>
    }
    function Done() {
      return <Text>Done</Text>
    }
    const host = await mount(
      <NavigationContainer>
        <Guarded.Navigator>
          <Guarded.Screen name="List" component={List} />
          <Guarded.Screen name="Draft" component={Draft} />
          <Guarded.Screen name="Done" component={Done} />
        </Guarded.Navigator>
      </NavigationContainer>,
    )
    await act(async () => list?.navigate('Draft'))
    const drafted = Number(entry().index)
    await act(async () => history.back())
    expect(visibleScreens(host)).toEqual(['Draft'])
    await act(async () => draft?.navigate('Done'))
    expect(visibleScreens(host)).toEqual(['Done'])
    expect(entry().index).toBe(drafted)
  })

  test('hides the header when headerShown is false', async () => {
    const host = await mount(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={Home} options={{ headerShown: false }} />
        </Stack.Navigator>
      </NavigationContainer>,
    )
    expect(host.querySelector('[role=banner]')).toBe(null)
  })
})

function First() {
  return <Text>First tab</Text>
}

describe('tab navigator on the web', () => {
  test('renders tabs lazily and switches between them', async () => {
    let secondRenders = 0
    function Second() {
      secondRenders++
      return <Text>Second tab</Text>
    }
    const host = await mount(
      <NavigationContainer>
        <Tabs.Navigator>
          <Tabs.Screen name="First" component={First} options={{ tabBarBadge: 3 }} />
          <Tabs.Screen name="Second" component={Second} options={{ title: 'Two' }} />
        </Tabs.Navigator>
      </NavigationContainer>,
    )
    const tabs = [...host.querySelectorAll('[role=tab]')]
    expect(tabs.map((tab) => tab.textContent)).toEqual(['3First', 'Two'])
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')
    expect(secondRenders).toBe(0)
    await act(async () => tabs[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(secondRenders).toBeGreaterThan(0)
    expect(visibleScreens(host)).toEqual(['Second tab'])
    expect(host.querySelectorAll('.rn-screen').length).toBe(2)
  })
})
