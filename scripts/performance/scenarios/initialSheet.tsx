import { createRef } from 'react'
import { createStackNavigator, NavigationContainer } from 'nitro-ui-navigation'
import { expect, render } from 'nitro-ui-harness'
import { Text, View, type ViewDefinitionMap } from 'nitro-ui-renderer'

const Stack = createStackNavigator<{ Home: undefined; Sheet: undefined }>()
const initialState = { index: 1, routes: [{ name: 'Home' }, { name: 'Sheet' }] }

function Home() {
  return <View layout={{ flex: 1 }} />
}

export async function prepareInitialSheet() {
  const tree = await render(null)
  const label = createRef<ViewDefinitionMap['Text']['view']>()
  function Sheet() {
    return <Text ref={label}>Initial sheet</Text>
  }
  return {
    async run() {
      await tree.rerender(
        <NavigationContainer initialState={initialState}>
          <Stack.Navigator>
            <Stack.Screen name="Home" component={Home} />
            <Stack.Screen name="Sheet" component={Sheet} options={{ presentation: 'modal' }} />
          </Stack.Navigator>
        </NavigationContainer>,
      )
    },
    verify() {
      const nativeLabel = label.current
      if (nativeLabel === null || nativeLabel.parent === undefined) throw new Error('Initial sheet did not mount')
      expect(nativeLabel.text).toBe('Initial sheet')
    },
  }
}
