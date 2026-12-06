import { createRef } from 'react'
import { createBottomTabNavigator, NavigationContainer } from 'nitro-ui-navigation'
import { expect, render } from 'nitro-ui-harness'
import { Text, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { NavigationTabs } from '../../../packages/nitro-ui-navigation/src/specs/NavigationTabs.nitro'

const Tabs = createBottomTabNavigator<{ Home: undefined; Other: undefined }>()
const colors = {
  tabBarActiveTintColor: '#f97316',
  tabBarInactiveTintColor: '#d1d5db',
  tabBarBackgroundColor: '#132238',
  tabBarActiveIndicatorColor: '#334155',
}

export async function prepareTabColors() {
  const label = createRef<ViewDefinitionMap['Text']['view']>()
  function Content() {
    return <Text ref={label}>Tab colors</Text>
  }
  function tree(custom: boolean) {
    return (
      <NavigationContainer>
        <Tabs.Navigator {...(custom ? colors : {})}>
          <Tabs.Screen name="Home" component={Content} />
          <Tabs.Screen name="Other" component={Content} />
        </Tabs.Navigator>
      </NavigationContainer>
    )
  }
  const mounted = await render(tree(false))
  let parent = label.current?.parent
  while (parent !== undefined && !(parent instanceof NavigationTabs)) parent = parent.parent
  if (!(parent instanceof NavigationTabs)) throw new Error('Missing native tab host')
  const tabs = parent
  return {
    async run() {
      for (let revision = 1; revision <= 15; revision++) await mounted.rerender(tree(revision % 2 === 1))
    },
    verify() {
      expect(tabs.colors?.activeTint).toBe(0xf97316ff)
      expect(tabs.colors?.inactiveTint).toBe(0xd1d5dbff)
      expect(tabs.colors?.background).toBe(0x132238ff)
      expect(tabs.colors?.indicator).toBe(0x334155ff)
    },
  }
}
