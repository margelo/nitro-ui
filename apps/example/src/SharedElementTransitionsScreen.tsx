import { useMemo } from 'react'
import { SharedElement, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { TapGestureRecognizer, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import { Text } from './Text'

const covers = {
  coast: { title: 'Coast', color: 0x265876ff },
  meadow: { title: 'Meadow', color: 0x46724aff },
}

const thumbnailSize = 88
const thumbnailCornerRadius = 8

type CoverId = keyof typeof covers

export type SharedElementRoutes = {
  SharedElementTransitions: undefined
  Notebook: { coverId: CoverId }
}

function Cover({ id, size }: { id: CoverId; size: number }) {
  const cover = covers[id]
  // Match the corner and label proportions when UIKit blends the two covers.
  const scale = size / thumbnailSize
  return (
    <SharedElement id={id}>
      <View
        layout={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}
        style={{ background: cover.color, cornerRadius: thumbnailCornerRadius * scale }}
      >
        <View style={{ scale: scale }}>
          <Text color="white">{cover.title}</Text>
        </View>
      </View>
    </SharedElement>
  )
}

function Thumbnail({ id }: { id: CoverId }) {
  const navigation = useNavigation<StackNavigationProp<SharedElementRoutes, 'SharedElementTransitions'>>()
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => navigation.push('Notebook', { coverId: id })
    return [tap]
  }, [id, navigation])

  return (
    <View gestureRecognizers={gestures}>
      <Cover id={id} size={thumbnailSize} />
    </View>
  )
}

export function SharedElementTransitionsScreen() {
  const insets = useSafeAreaInsets()
  return (
    <View layout={{
      flex: 1,
      paddingTop: insets.top + 16,
      paddingLeft: insets.left + 16,
      paddingRight: insets.right + 16,
      gap: 16,
    }}>
      <Text>Tap a cover to open its notebook.</Text>
      <View layout={{ flexDirection: 'row', gap: 16 }}>
        <Thumbnail id="coast" />
        <Thumbnail id="meadow" />
      </View>
    </View>
  )
}

export function NotebookScreen({ route }: { route: { params: SharedElementRoutes['Notebook'] } }) {
  const insets = useSafeAreaInsets()
  const { coverId } = route.params
  return (
    <View layout={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 16, gap: 16 }}>
      <Cover id={coverId} size={240} />
      <Text>{covers[coverId].title} notebook</Text>
    </View>
  )
}
