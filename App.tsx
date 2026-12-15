import { useLayoutEffect, useMemo } from 'react'
import { TapGestureRecognizer, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import {
  NavigationContainer,
  SharedElement,
  createStackNavigator,
  useNavigation,
  type StackNavigationProp,
} from 'nitro-ui-navigation'
import { Text } from './Text'

const covers = {
  coast: { title: 'Coast', color: 0x265876ff },
  meadow: { title: 'Meadow', color: 0x46724aff },
}
type CoverId = keyof typeof covers
type Routes = { Shelf: undefined; Notebook: { coverId: CoverId; visit: number } }
const Stack = createStackNavigator<Routes>()

const thumbnailSize = 88

const visitLabels: Record<CoverId, string[]> = {
  meadow: ['Meadow notebook, visit 1', 'Meadow notebook, visit 2', 'Meadow notebook, visit 3'],
  coast: ['Coast notebook, visit 1', 'Coast notebook, visit 2', 'Coast notebook, visit 3'],
}

function Cover({ id, size }: { id: CoverId; size: number }) {
  const cover = covers[id]
  const scale = size / thumbnailSize
  return (
    <SharedElement id={id}>
      <View
        layout={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}
        style={{ background: cover.color, cornerRadius: 8 * scale }}
      >
        <View style={{ scale: scale }}>
          <Text color="white">{cover.title}</Text>
        </View>
      </View>
    </SharedElement>
  )
}

const visits: Record<CoverId, number> = { coast: 0, meadow: 0 }

function Thumbnail({ id }: { id: CoverId }) {
  const navigation = useNavigation<StackNavigationProp<Routes, 'Shelf'>>()
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => {
      visits[id] += 1
      navigation.push('Notebook', { coverId: id, visit: visits[id] })
    }
    return [tap]
  }, [id, navigation])
  return (
    <View gestureRecognizers={gestures}>
      <Cover id={id} size={thumbnailSize} />
    </View>
  )
}

function Shelf() {
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 16, paddingLeft: 16, gap: 16 }}>
      <Text>Shelf ready</Text>
      <View layout={{ flexDirection: 'row', gap: 16 }}>
        <Thumbnail id="coast" />
        <Thumbnail id="meadow" />
      </View>
    </View>
  )
}

function Notebook({ route }: { route: { params: Routes['Notebook'] } }) {
  const navigation = useNavigation<StackNavigationProp<Routes, 'Notebook'>>()
  const insets = useSafeAreaInsets()
  const { coverId, visit } = route.params
  const close = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => navigation.goBack()
    return [tap]
  }, [navigation])
  const label = visitLabels[coverId][visit - 1] ?? 'Too many visits'
  return (
    <View layout={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 16, gap: 16 }}>
      <Cover id={coverId} size={240} />
      <Text>{label}</Text>
      <Text
        layout={{ paddingHorizontal: 12, paddingVertical: 10 }}
        style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 4 }}
        gestureRecognizers={close}
      >
        Close notebook
      </Text>
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Shelf">
        <Stack.Screen name="Shelf" component={Shelf} options={{ title: 'Shelf' }} />
        <Stack.Screen
          name="Notebook"
          component={Notebook}
          options={({ route }) => ({ title: 'Notebook', sharedElementId: route.params.coverId })}
        />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
