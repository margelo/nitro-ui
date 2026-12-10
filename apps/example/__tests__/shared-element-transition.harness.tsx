import { createRef, useState, type RefObject } from 'react'
import { Platform } from 'nitro-ui-core'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { createStackNavigator, NavigationContainer, SharedElement, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text, View, type ViewDefinitionMap, type ViewRef } from 'nitro-ui-renderer'

// A shared element transition resizes the destination's view from the source's bounds without
// running layout, so the views inside it need their own frames animated to stay in place.
// Android used to leave them at their destination frames, where a centered label sat outside
// the cover while it was still small. These tests read the native frames of the cover and its
// label on every frame of the transition.
//
// iOS zooms a snapshot of the destination with UIKit and never changes these frames, so there
// is nothing for the tests to read there.
const suite = Platform.OS === 'android' ? describe : describe.skip

const thumbnailSize = 72
const coverSize = 240
// Android rounds the cover and the label to whole pixels separately on every frame.
const tolerance = 2

type Routes = { Shelf: undefined; Notebook: undefined }
type TextRef = ViewDefinitionMap['Text']['view']
type Frame = ReturnType<ViewRef['getFrame']>
type CoverRefs = { cover: RefObject<ViewRef | null>; label: RefObject<TextRef | null> }
type Sample = { cover: Frame; label: Frame }

const Stack = createStackNavigator<Routes>()

function Cover(props: { refs: CoverRefs; size: number; title: string; fontSize: number }) {
  return (
    <SharedElement id="cover">
      <View
        ref={props.refs.cover}
        layout={{ width: props.size, height: props.size, justifyContent: 'center', alignItems: 'center' }}
        style={{ background: 0x46724aff }}
      >
        <Text ref={props.refs.label} fontSize={props.fontSize} color={0xffffffff}>{props.title}</Text>
      </View>
    </SharedElement>
  )
}

function createScene(fonts: { shelf: number; notebook: number }) {
  const shelf: CoverRefs = { cover: createRef(), label: createRef() }
  const notebook: CoverRefs = { cover: createRef(), label: createRef() }
  const controls: { navigation: StackNavigationProp<Routes> | undefined; setTitle: ((title: string) => void) | undefined } = {
    navigation: undefined,
    setTitle: undefined,
  }

  function Shelf() {
    controls.navigation = useNavigation<StackNavigationProp<Routes>>()
    return (
      <View layout={{ padding: 16 }}>
        <Cover refs={shelf} size={thumbnailSize} title="Meadow" fontSize={fonts.shelf} />
      </View>
    )
  }

  function Notebook() {
    const [title, setTitle] = useState('Meadow')
    controls.setTitle = setTitle
    return <Cover refs={notebook} size={coverSize} title={title} fontSize={fonts.notebook} />
  }

  const element = (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Shelf">
        <Stack.Screen name="Shelf" component={Shelf} />
        <Stack.Screen name="Notebook" component={Notebook} options={{ sharedElementId: 'cover' }} />
      </Stack.Navigator>
    </NavigationContainer>
  )

  function navigation() {
    if (controls.navigation === undefined) throw new Error('The shelf screen did not render')
    return controls.navigation
  }
  function setTitle(title: string) {
    if (controls.setTitle === undefined) throw new Error('The notebook screen did not render')
    controls.setTitle(title)
  }
  return { element: element, shelf: shelf, notebook: notebook, navigation: navigation, setTitle: setTitle }
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

function read(refs: CoverRefs): Sample | undefined {
  const cover = refs.cover.current
  const label = refs.label.current
  if (cover === null || label === null) return undefined
  return { cover: cover.getFrame(), label: label.getFrame() }
}

function isResizing(sample: Sample) {
  return sample.cover.width > thumbnailSize && sample.cover.width < coverSize
}

/** Reads the cover on every frame until it has passed through the transition and rests at `size`. */
async function watchTransition(refs: CoverRefs, size: number, onResizing?: () => void): Promise<Sample[]> {
  const samples: Sample[] = []
  const deadline = performance.now() + 3000
  let resized = false
  let resting = 0
  while (resting < 3 && performance.now() < deadline) {
    await nextFrame()
    const sample = read(refs)
    if (sample === undefined) continue
    samples.push(sample)
    if (isResizing(sample)) {
      if (!resized) onResizing?.()
      resized = true
      resting = 0
    } else if (resized && sample.cover.width === size) {
      resting++
    }
  }
  // Without this the frames below would only show a cover that never moved.
  expect(resized).toBe(true)
  expect(resting).toBe(3)
  return samples
}

async function watchFor(milliseconds: number) {
  const deadline = performance.now() + milliseconds
  while (performance.now() < deadline) await nextFrame()
}

function expectCentered(sample: Sample) {
  const horizontal = sample.label.x + sample.label.width / 2 - sample.cover.width / 2
  const vertical = sample.label.y + sample.label.height / 2 - sample.cover.height / 2
  expect(Math.abs(horizontal)).toBeLessThanOrEqual(tolerance)
  expect(Math.abs(vertical)).toBeLessThanOrEqual(tolerance)
}

async function mount(fonts: { shelf: number; notebook: number }) {
  const scene = createScene(fonts)
  await render(scene.element)
  const thumbnail = await waitFor(() => {
    const sample = read(scene.shelf)
    if (sample === undefined) throw new Error('Did not mount the thumbnail')
    expect(sample.cover.width).toBe(thumbnailSize)
    expect(sample.label.width).toBeGreaterThan(0)
    return sample
  })
  // The transition starts from laid-out views, which takes a frame after the first commit.
  await nextFrame()
  await nextFrame()
  return { ...scene, thumbnail: thumbnail }
}

suite('Shared element transition', () => {
  it('keeps the label centered while the cover grows on push', async () => {
    const scene = await mount({ shelf: 17, notebook: 17 })
    scene.navigation().push('Notebook')
    const samples = await watchTransition(scene.notebook, coverSize)
    for (const sample of samples) expectCentered(sample)
  })

  it('keeps the label centered while the cover shrinks on pop', async () => {
    const scene = await mount({ shelf: 17, notebook: 17 })
    scene.navigation().push('Notebook')
    await watchTransition(scene.notebook, coverSize)
    scene.navigation().goBack()
    const samples = await watchTransition(scene.shelf, thumbnailSize)
    for (const sample of samples) expectCentered(sample)
    expect(samples.at(-1)).toEqual(scene.thumbnail)
  })

  it('keeps a label centered when its size differs between the screens', async () => {
    const scene = await mount({ shelf: 12, notebook: 28 })
    scene.navigation().push('Notebook')
    const pushed = await watchTransition(scene.notebook, coverSize)
    for (const sample of pushed) expectCentered(sample)
    const large = pushed.at(-1)
    if (large === undefined) throw new Error('Did not read the pushed cover')
    expect(large.label.height).toBeGreaterThan(scene.thumbnail.label.height)

    scene.navigation().goBack()
    const popped = await watchTransition(scene.shelf, thumbnailSize)
    for (const sample of popped) expectCentered(sample)
    expect(popped.at(-1)).toEqual(scene.thumbnail)
  })

  it('returns to the thumbnail when Back interrupts the push', async () => {
    const scene = await mount({ shelf: 17, notebook: 17 })
    scene.navigation().push('Notebook')
    await waitFor(() => {
      const sample = read(scene.notebook)
      if (sample === undefined || !isResizing(sample)) throw new Error('The push did not start resizing the cover')
    }, { interval: 4 })
    scene.navigation().goBack()
    // The thumbnail already has its resting frame before the pop starts moving it, so wait out the transition.
    await watchFor(1000)
    expect(read(scene.shelf)).toEqual(scene.thumbnail)

    // The interrupted views must not leak their half-way frames into the next transition.
    scene.navigation().push('Notebook')
    const samples = await watchTransition(scene.notebook, coverSize)
    for (const sample of samples) expectCentered(sample)
    scene.navigation().goBack()
    const popped = await watchTransition(scene.shelf, thumbnailSize)
    expect(popped.at(-1)).toEqual(scene.thumbnail)
  }, 15_000)

  it('lays out a label that changes during the transition', async () => {
    const scene = await mount({ shelf: 17, notebook: 17 })
    scene.navigation().push('Notebook')
    const samples = await watchTransition(scene.notebook, coverSize, () => {
      scene.setTitle('Meadow in the morning')
    })
    const short = samples.at(0)
    if (short === undefined) throw new Error('Did not read the pushed cover')
    await watchFor(250)
    const settled = read(scene.notebook)
    if (settled === undefined) throw new Error('The pushed cover was unmounted')
    expect(settled.cover.width).toBe(coverSize)
    expect(settled.label.width).toBeGreaterThan(short.label.width)
    expectCentered(settled)
  })
})
