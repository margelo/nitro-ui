// A screen keeps its List rows while the stack animates it out. React deletes the screen when the pop
// starts, and the List used to take every row out of its cell and clear the native list then, so the
// list went blank for the whole exit animation.
import { useLayoutEffect } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { List, ListDataSource, Text, View, type ListItem, type ListRenderers, type ViewRef } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'

type Routes = { Home: undefined; Rows: undefined }
type RowTypes = { row: { title: string } }
const Stack = createStackNavigator<Routes>()

const items: readonly ListItem<RowTypes>[] = Array.from({ length: 50 }, (_, index) => ({
  key: `${index}`,
  type: 'row',
  data: { title: `Row ${index}` },
}))

function Home() {
  return <View layout={{ flex: 1 }}><Text>Home</Text></View>
}

describe('List in a popped screen', () => {
  it('keeps its rows in their cells after React deletes the screen', async () => {
    const rows = new Map<string, ViewRef>()
    const screen = { mounted: false, goBack: () => {} }
    const renderers: ListRenderers<RowTypes> = {
      row: ({ item }) => (
        <View
          ref={(view: ViewRef | null) => {
            if (view !== null) rows.set(item.key, view)
          }}
          layout={{ height: 48 }}
        >
          <Text>{item.data.title}</Text>
        </View>
      ),
    }
    const dataSource = new ListDataSource<RowTypes>()
    dataSource.replaceData(items)
    function Rows() {
      const navigation = useNavigation<StackNavigationProp<Routes>>()
      useLayoutEffect(() => {
        screen.mounted = true
        screen.goBack = () => navigation.goBack()
        return () => { screen.mounted = false }
      }, [navigation])
      return <List dataSource={dataSource} renderers={renderers} />
    }
    await render(
      <NavigationContainer initialState={{ index: 1, routes: [{ name: 'Home' }, { name: 'Rows' }] }}>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={Home} />
          <Stack.Screen name="Rows" component={Rows} />
        </Stack.Navigator>
      </NavigationContainer>,
    )
    await waitFor(() => expect(rows.get('0')?.parent).toBeDefined(), { timeout: 3000 })
    const shown = [...rows.values()].filter((row) => row.parent !== undefined)
    expect(shown.length).toBeGreaterThan(0)

    screen.goBack()
    await waitFor(() => expect(screen.mounted).toBe(false), { timeout: 3000 })
    // The stack is still animating the screen out. Every row it showed stays in its cell.
    const detached = shown.filter((row) => row.parent === undefined)
    expect(detached).toEqual([])
  })
})
