import { createRef } from 'react'
import { Platform } from 'nitro-ui-core'
import { expect, it, render, waitFor } from 'nitro-ui-harness'
import { createBottomTabNavigator, NavigationContainer, type BottomTabBarProps } from 'nitro-ui-navigation'
import { Text, View, type ViewDefinitionMap, type ViewRef } from 'nitro-ui-renderer'

const Tab = createBottomTabNavigator()

function Home() {
  return <View layout={{ flex: 1 }} />
}

it('switches tabs from a custom bar and keeps the screen when the bar changes', async () => {
  const bar = createRef<ViewDefinitionMap['Text']['view']>()
  const screen = createRef<ViewRef>()
  let navigation: BottomTabBarProps['navigation'] | undefined

  function tabs(mode: 'solid' | 'floating' | 'native') {
    function renderBar(props: BottomTabBarProps) {
      navigation = props.navigation
      const route = props.state.routes[props.state.index]
      if (route === undefined) throw new Error('Missing active tab')
      const title = props.descriptors[route.key]?.options.title ?? route.name
      const layout = mode === 'floating' ? { position: 'absolute', bottom: 0, height: 48 } as const : { height: 48 }
      return <Text ref={bar} layout={layout}>{title}</Text>
    }

    return (
      <NavigationContainer>
        <Tab.Navigator tabBar={mode === 'native' ? undefined : renderBar}>
          <Tab.Screen name="Home" component={Home} />
          <Tab.Screen name="Settings" options={{ title: 'Preferences' }}>
            {() => <View ref={screen} layout={{ flex: 1 }} />}
          </Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    )
  }

  function expectScreenHeight(mode: 'solid' | 'floating') {
    const frame = bar.current?.getFrame()
    if (frame === undefined) throw new Error('Missing custom bar')
    expect(frame.y).toBeGreaterThan(0)
    expect(screen.current?.getFrame().height).toBeCloseTo(mode === 'floating' ? frame.y + frame.height : frame.y, 0)
  }

  const tree = await render(tabs('solid'))
  expect(bar.current?.text).toBe('Home')
  navigation?.jumpTo('Settings')
  await waitFor(() => {
    expect(bar.current?.text).toBe('Preferences')
    expectScreenHeight('solid')
  })
  const settings = screen.current

  await tree.rerender(tabs('native'))
  expect(bar.current).toBe(null)
  expect(screen.current).toBe(settings)

  await tree.rerender(tabs('floating'))
  expect(bar.current?.text).toBe('Preferences')
  expect(screen.current).toBe(settings)
  await waitFor(() => expectScreenHeight('floating'))
})

const itAndroid = Platform.select({ android: it, ios: it.skip })

itAndroid('opens tab six and switches to tab seven with a custom bar', async () => {
  const sixth = createRef<ViewRef>()
  const seventh = createRef<ViewRef>()
  let navigation: BottomTabBarProps['navigation'] | undefined

  function renderBar(props: BottomTabBarProps) {
    navigation = props.navigation
    return <View layout={{ height: 48 }} />
  }

  await render(
    <NavigationContainer>
      <Tab.Navigator initialRouteName="Six" tabBar={renderBar}>
        {['One', 'Two', 'Three', 'Four', 'Five'].map(name => <Tab.Screen key={name} name={name} component={Home} />)}
        <Tab.Screen name="Six">{() => <View ref={sixth} layout={{ flex: 1 }} />}</Tab.Screen>
        <Tab.Screen name="Seven">{() => <View ref={seventh} layout={{ flex: 1 }} />}</Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>,
  )
  await waitFor(() => expect(sixth.current?.getFrame().height).toBeGreaterThan(0))
  navigation?.jumpTo('Seven')
  await waitFor(() => expect(seventh.current?.getFrame().height).toBeGreaterThan(0))
})
