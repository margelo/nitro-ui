import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { expect, test } from 'bun:test'

if (typeof document === 'undefined') GlobalRegistrator.register({ url: 'http://localhost:8081/', width: 390, height: 844 })
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

// A page before the app, then entries an earlier load of the app pushed before the user reloaded on the deepest one.
history.replaceState(null, '', '#/outside')
history.pushState({ reactNitro: 0, reactNitroSession: 'earlier' }, '', '#/Home')
history.pushState({ reactNitro: 1, reactNitroSession: 'earlier' }, '', '#/Home/Details')
history.pushState({ reactNitro: 2, reactNitroSession: 'earlier' }, '', '#/Home/Details/Details')

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { Text, ViewControllerContext } = await import('react-nitro-renderer')
const { ViewController } = await import('react-nitro-renderer/web')
const { createStackNavigator, NavigationContainer, useNavigation } = await import('../src/index.web')
const { RootLayoutContext } = await import('../../react-nitro-renderer/src/contexts/RootLayoutContext')

const Stack = createStackNavigator<{ Home: undefined; Details: undefined }>()
let navigation: { navigate: (name: 'Details') => void } | undefined

function Home() {
  navigation = useNavigation<{ navigate: (name: 'Details') => void }>()
  return <Text>Home</Text>
}

function Details() {
  return <Text>Details</Text>
}

function visibleScreens(host: HTMLElement): string[] {
  return [...host.querySelectorAll('.rn-screen')].filter((screen) => screen.getAttribute('aria-hidden') !== 'true').map((screen) => screen.textContent ?? '')
}

function session(): unknown {
  const state: unknown = history.state
  return typeof state === 'object' && state !== null && 'reactNitroSession' in state ? state.reactNitroSession : undefined
}

async function mount(): Promise<HTMLElement> {
  const controller = new ViewController()
  document.body.append(controller.view.element)
  const root = createRoot(controller.view.element)
  await act(async () => root.render(
    <ViewControllerContext value={controller}>
      <RootLayoutContext value={() => {}}>
        <NavigationContainer>
          <Stack.Navigator>
            <Stack.Screen name="Home" component={Home} />
            <Stack.Screen name="Details" component={Details} />
          </Stack.Navigator>
        </NavigationContainer>
      </RootLayoutContext>
    </ViewControllerContext>,
  ))
  return controller.view.element
}

test('one Back from the first screen leads out through entries from an earlier page load', async () => {
  const host = await mount()
  await act(async () => history.back())
  expect(location.hash).toBe('#/outside')
  await act(async () => history.forward())
  expect(location.hash).toBe('#/Home')
  expect(session()).not.toBe('earlier')
  await act(async () => navigation?.navigate('Details'))
  expect(visibleScreens(host)).toEqual(['Details'])
  await act(async () => history.back())
  expect(visibleScreens(host)).toEqual(['Home'])
  expect(location.hash).toBe('#/Home')
})
