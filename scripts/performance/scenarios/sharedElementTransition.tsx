import { createRef, useMemo, type RefObject } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { createStackNavigator, NavigationContainer, SharedElement, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { TapGestureRecognizer, Text, View, type ViewDefinitionMap, type ViewRef } from 'nitro-ui-renderer'
import type { DriveInteraction } from './interactionTypes'

// The native driver taps the cover once per transition and waits for it to reach these sizes.
// Keep all three in step with BenchmarkInteraction.kt.
const rounds = 4
const thumbnailSize = 96
const coverSize = 288

const rowCount = 6
const columnCount = 4

type Routes = { Shelf: undefined; Notebook: undefined }
type TextRef = ViewDefinitionMap['Text']['view']
type CoverRefs = { cover: RefObject<ViewRef | null>; labels: RefObject<TextRef | null>[] }

const Stack = createStackNavigator<Routes>()

function createCoverRefs(): CoverRefs {
  return {
    cover: createRef(),
    labels: Array.from({ length: rowCount * columnCount }, () => createRef<TextRef>()),
  }
}

// The transition animates the frame of every view inside the cover, so the cover holds a grid of labeled cells.
function Cover(props: { refs: CoverRefs; size: number; tapped: () => void }) {
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = props.tapped
    return [tap]
  }, [props.tapped])
  const rows = Array.from({ length: rowCount }, (_, row) => (
    <View key={row} layout={{ flex: 1, flexDirection: 'row' }}>
      {Array.from({ length: columnCount }, (_, column) => {
        const index = row * columnCount + column
        return (
          <View key={column} layout={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Text ref={props.refs.labels[index]} fontSize={8} color={0xffffffff}>{String(index)}</Text>
          </View>
        )
      })}
    </View>
  ))
  return (
    <View gestureRecognizers={gestures} layout={{ alignSelf: 'flex-start' }}>
      <SharedElement id="cover">
        <View ref={props.refs.cover} layout={{ width: props.size, height: props.size }} style={{ background: 0x265876ff }}>
          {rows}
        </View>
      </SharedElement>
    </View>
  )
}

function readFrames(refs: CoverRefs) {
  const cover = refs.cover.current
  if (cover === null) throw new Error('Did not mount the cover')
  const labels = refs.labels.map((label) => {
    const view = label.current
    if (view === null) throw new Error('Did not mount a cover label')
    return view.getFrame()
  })
  return { cover: cover.getFrame(), labels: labels }
}

/** Pushes and pops a screen whose cover grows out of a thumbnail, with a native tap starting each transition. */
export async function prepareSharedElementTransition(drive: DriveInteraction) {
  const thumbnail = createCoverRefs()
  const notebook = createCoverRefs()
  let pushes = 0
  let pops = 0

  function Shelf() {
    const navigation = useNavigation<StackNavigationProp<Routes>>()
    const push = useMemo(() => () => {
      pushes++
      navigation.push('Notebook')
    }, [navigation])
    return (
      <View layout={{ padding: 16 }}>
        <Cover refs={thumbnail} size={thumbnailSize} tapped={push} />
      </View>
    )
  }

  function Notebook() {
    const navigation = useNavigation<StackNavigationProp<Routes>>()
    const pop = useMemo(() => () => {
      pops++
      navigation.goBack()
    }, [navigation])
    return <Cover refs={notebook} size={coverSize} tapped={pop} />
  }

  await render(
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Shelf">
        <Stack.Screen name="Shelf" component={Shelf} />
        <Stack.Screen name="Notebook" component={Notebook} options={{ sharedElementId: 'cover' }} />
      </Stack.Navigator>
    </NavigationContainer>,
  )
  const resting = await waitFor(() => {
    const frames = readFrames(thumbnail)
    expect(frames.cover.width).toBe(thumbnailSize)
    for (const label of frames.labels) expect(label.width).toBeGreaterThan(0)
    return frames
  })

  return {
    run: () => drive('shared-element-transition'),
    verify: () => {
      expect(pushes).toBe(rounds)
      expect(pops).toBe(rounds)
      // Every transition moved these views. They have to rest where layout put them.
      expect(readFrames(thumbnail)).toEqual(resting)
    },
  }
}
