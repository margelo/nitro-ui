// Layout, view refs, gestures, images and colors, checked on every platform so the web renderer matches native.
import { Platform } from 'react-nitro-core'
import { describe, expect, it, render, waitFor } from 'react-nitro-harness'
import {
  AnimationCurve,
  createListDataSource,
  GestureRecognizerState,
  List,
  LongPressGestureRecognizer,
  PanGestureRecognizer,
  processColor,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
  type TextInputRef,
  type ViewSpec,
} from 'react-nitro-renderer'
import { Application, ImageFactory, type Label } from 'react-nitro-renderer/hybrids'

type Frame = { x: number; y: number; width: number; height: number }

function rounded(frame: Frame): Frame {
  return { x: Math.round(frame.x), y: Math.round(frame.y), width: Math.round(frame.width), height: Math.round(frame.height) }
}

function viewRefs() {
  const views = new Map<string, ViewSpec>()
  const ref = (name: string) => (view: ViewSpec | null) => {
    if (view === null) views.delete(name)
    else views.set(name, view)
  }
  const get = (name: string): ViewSpec => {
    const view = views.get(name)
    if (view === undefined) throw new Error(`${name} is not mounted`)
    return view
  }
  return { ref: ref, frame: (name: string) => rounded(get(name).getFrame()), get: get }
}

describe('layout', () => {
  it('stacks children in a column and stretches them by default', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View ref={ref('root')} layout={{ width: 200, height: 300, padding: 10 }}>
        <View ref={ref('a')} layout={{ height: 40 }} />
        <View ref={ref('b')} layout={{ height: 60 }} />
      </View>,
    )
    expect(frame('root')).toEqual({ x: 0, y: 0, width: 200, height: 300 })
    expect(frame('a')).toEqual({ x: 10, y: 10, width: 180, height: 40 })
    expect(frame('b')).toEqual({ x: 10, y: 50, width: 180, height: 60 })
  })

  it('splits free space with flex and keeps explicit sizes', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 300, height: 100, flexDirection: 'row' }}>
        <View ref={ref('fixed')} layout={{ width: 60 }} />
        <View ref={ref('one')} layout={{ flex: 1 }} />
        <View ref={ref('two')} layout={{ flex: 2 }} />
      </View>,
    )
    expect(frame('fixed')).toEqual({ x: 0, y: 0, width: 60, height: 100 })
    expect(frame('one')).toEqual({ x: 60, y: 0, width: 80, height: 100 })
    expect(frame('two')).toEqual({ x: 140, y: 0, width: 160, height: 100 })
  })

  it('does not shrink children by default, so they overflow', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 100, height: 50, flexDirection: 'row' }}>
        <View ref={ref('a')} layout={{ width: 80 }} />
        <View ref={ref('b')} layout={{ width: 80 }} />
      </View>,
    )
    expect(frame('a').width).toBe(80)
    expect(frame('b')).toEqual({ x: 80, y: 0, width: 80, height: 50 })
  })

  it('shrinks children that opt in with flexShrink', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 100, height: 50, flexDirection: 'row' }}>
        <View ref={ref('a')} layout={{ width: 80, flexShrink: 1 }} />
        <View ref={ref('b')} layout={{ width: 80, flexShrink: 1 }} />
      </View>,
    )
    expect(frame('a').width).toBe(50)
    expect(frame('b').x).toBe(50)
  })

  it('prefers edge, then axis, then all for margins and padding', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 200, height: 200, paddingHorizontal: 20, padding: 5, paddingLeft: 30 }}>
        <View ref={ref('child')} layout={{ height: 10, margin: 1, marginVertical: 3, marginTop: 7 }} />
      </View>,
    )
    expect(frame('child')).toEqual({ x: 31, y: 12, width: 148, height: 10 })
  })

  it('aligns and justifies content, with gaps', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 200, height: 100, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: 10 }}>
        <View ref={ref('a')} layout={{ width: 20, height: 20 }} />
        <View ref={ref('b')} layout={{ width: 20, height: 40 }} />
        <View ref={ref('c')} layout={{ width: 20, height: 60 }} />
      </View>,
    )
    expect(frame('a')).toEqual({ x: 0, y: 40, width: 20, height: 20 })
    expect(frame('b')).toEqual({ x: 90, y: 30, width: 20, height: 40 })
    expect(frame('c')).toEqual({ x: 180, y: 20, width: 20, height: 60 })
  })

  it('wraps rows with row and column gaps', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 100, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View ref={ref('a')} layout={{ width: 45, height: 20 }} />
        <View ref={ref('b')} layout={{ width: 45, height: 20 }} />
        <View ref={ref('c')} layout={{ width: 45, height: 20 }} />
      </View>,
    )
    expect(frame('b')).toEqual({ x: 55, y: 0, width: 45, height: 20 })
    expect(frame('c')).toEqual({ x: 0, y: 30, width: 45, height: 20 })
  })

  it('positions absolute children against the padding box, and ignores offsets on static views', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 200, height: 200, padding: 20, borderWidth: 5 }}>
        <View ref={ref('absolute')} layout={{ position: 'absolute', right: 10, bottom: 10, width: 30, height: 30 }} />
        <View ref={ref('static')} layout={{ position: 'static', top: 50, left: 50, height: 10 }} />
      </View>,
    )
    expect(frame('absolute')).toEqual({ x: 155, y: 155, width: 30, height: 30 })
    expect(frame('static')).toEqual({ x: 25, y: 25, width: 150, height: 10 })
  })

  it('derives a dimension from aspectRatio', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 300, alignItems: 'flex-start' }}>
        <View ref={ref('image')} layout={{ width: 160, aspectRatio: 16 / 9 }} />
      </View>,
    )
    expect(frame('image')).toEqual({ x: 0, y: 0, width: 160, height: 90 })
  })

  it('applies min and max sizes', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View layout={{ width: 300, height: 100, flexDirection: 'row' }}>
        <View ref={ref('min')} layout={{ width: 10, minWidth: 50 }} />
        <View ref={ref('max')} layout={{ flex: 1, maxWidth: 100 }} />
      </View>,
    )
    expect(frame('min').width).toBe(50)
    expect(frame('max')).toEqual({ x: 50, y: 0, width: 100, height: 100 })
  })

  it('reports frames before transforms', async () => {
    const { ref, frame, get } = viewRefs()
    await render(
      <View layout={{ width: 100, height: 100 }}>
        <View ref={ref('moved')} layout={{ width: 40, height: 40 }} style={{ translateX: 25, scale: 2 }} />
      </View>,
    )
    expect(frame('moved')).toEqual({ x: 0, y: 0, width: 40, height: 40 })
    expect(get('moved').translation).toEqual({ x: 25, y: 0, z: 0 })
    expect(get('moved').scale).toEqual({ x: 2, y: 2, z: 2 })
  })

  it('sizes text to its content and wraps it at the parent width', async () => {
    const labels = new Map<string, Label>()
    const ref = (name: string) => (label: Label | null) => {
      if (label !== null) labels.set(name, label)
    }
    await render(
      <View layout={{ width: 120, alignItems: 'flex-start' }}>
        <Text ref={ref('short')}>Hi</Text>
        <Text ref={ref('long')}>A sentence long enough to wrap onto several lines</Text>
      </View>,
    )
    const short = labels.get('short')?.getFrame()
    const long = labels.get('long')?.getFrame()
    expect(short === undefined || long === undefined).toBe(false)
    if (short === undefined || long === undefined) return
    expect(short.width).toBeLessThan(60)
    expect(long.width).toBeLessThanOrEqual(120)
    expect(long.height).toBeGreaterThan(short.height * 2)
  })
})

describe('view refs', () => {
  it('reads and writes visual properties', async () => {
    const { ref, get } = viewRefs()
    await render(<View ref={ref('view')} layout={{ width: 50, height: 50 }} style={{ background: 'red', opacity: 0.5, cornerRadius: 8 }} />)
    const view = get('view')
    expect(view.backgroundColor).toBe(0xff0000ff)
    expect(view.opacity).toBe(0.5)
    expect(view.cornerRadius).toBe(8)
    view.setBackgroundColor(0x00ff0080)
    expect(view.backgroundColor).toBe(0x00ff0080)
    view.setBackgroundColor(undefined)
    expect(view.backgroundColor).toBeUndefined()
    view.opacity = 1
    expect(view.opacity).toBe(1)
    view.setTranslation(5, 6, 0)
    expect(view.translation).toEqual({ x: 5, y: 6, z: 0 })
    view.setScale(1, 1, 1)
    expect(view.scale).toEqual({ x: 1, y: 1, z: 1 })
    view.maskedCorners = ['topLeft', 'bottomRight']
    expect([...view.maskedCorners].sort()).toEqual(['bottomRight', 'topLeft'])
    view.isUserInteractionEnabled = false
    expect(view.isUserInteractionEnabled).toBe(false)
  })

  it('rejects invalid colors', async () => {
    const { ref, get } = viewRefs()
    await render(<View ref={ref('view')} layout={{ width: 10, height: 10 }} />)
    expect(() => get('view').setBackgroundColor(-1)).toThrow()
    expect(() => processColor('not a color')).toThrow()
  })

  it('knows its parent', async () => {
    const { ref, get } = viewRefs()
    await render(
      <View ref={ref('parent')} layout={{ width: 10, height: 10 }}>
        <View ref={ref('child')} layout={{ width: 5, height: 5 }} />
      </View>,
    )
    expect(get('child').parent?.equals(get('parent'))).toBe(true)
  })

  it('animates properties to their final values', async () => {
    const { ref, get } = viewRefs()
    await render(<View ref={ref('view')} layout={{ width: 10, height: 10 }} />)
    const view = get('view')
    const animator = view.animate(0.05, AnimationCurve.EaseInOut, () => {
      view.opacity = 0.25
    })
    animator.startAnimation()
    expect(view.opacity).toBe(0.25)
    await new Promise<void>((resolve) => setTimeout(resolve, 120))
    expect(view.opacity).toBe(0.25)
    const spring = view.animateSpring(0.05, 0.8, () => view.setTranslation(3, 0, 0))
    spring.startAnimation()
    spring.stopAnimation(true)
  })

  it('creates views imperatively', () => {
    const view = Application.createView()
    view.setBackgroundColor(0x112233ff)
    expect(view.backgroundColor).toBe(0x112233ff)
    expect(typeof Application.supportsShadows).toBe('boolean')
  })
})

describe('text', () => {
  it('exposes typography through the label ref', async () => {
    const captured: { label: Label | null } = { label: null }
    await render(<Text ref={(value) => { captured.label = value }} fontSize={20} fontWeight="bold" numberOfLines={2} color="blue">Hello</Text>)
    const current = captured.label
    expect(current === null).toBe(false)
    if (current === null) return
    expect(current.text).toBe('Hello')
    expect(current.fontSize).toBe(20)
    expect(current.fontWeight).toBe('bold')
    expect(current.color).toBe(0x0000ffff)
  })
})

describe('text input', () => {
  it('sets text, placeholder and focus through its ref', async () => {
    const captured: { input: TextInputRef | null } = { input: null }
    await render(<TextInput ref={(value) => { captured.input = value }} defaultValue="start" placeholder="Type here" />)
    const current = captured.input
    expect(current === null).toBe(false)
    if (current === null) return
    expect(current.text).toBe('start')
    expect(current.placeholder).toBe('Type here')
    expect(current.multiline).toBe(false)
    current.setText('changed')
    expect(current.text).toBe('changed')
    expect(current.focus()).toBe(true)
    expect(current.isFocused).toBe(true)
    expect(current.blur()).toBe(true)
    expect(current.isFocused).toBe(false)
  })
})

describe('gesture recognizers', () => {
  it('start possible and enabled with UIKit defaults', () => {
    const tap = new TapGestureRecognizer()
    const longPress = new LongPressGestureRecognizer()
    const pan = new PanGestureRecognizer()
    expect(tap.state).toBe(GestureRecognizerState.Possible)
    expect(tap.isEnabled).toBe(true)
    expect(tap.numberOfTouches).toBe(0)
    expect(tap.numberOfTapsRequired).toBe(1)
    expect(longPress.minimumPressDuration).toBe(0.5)
    expect(longPress.allowableMovement).toBe(10)
    expect(longPress.numberOfTapsRequired).toBe(0)
    expect(pan.minimumNumberOfTouches).toBe(1)
    expect(pan.maximumNumberOfTouches).toBeGreaterThan(10)
  })

  it('attach to views through props and detach on unmount', async () => {
    const tap = new TapGestureRecognizer()
    const result = await render(<View gestureRecognizers={() => [tap]} layout={{ width: 50, height: 50 }} />)
    await result.unmount()
    expect(tap.state).toBe(GestureRecognizerState.Possible)
  })
})

describe('scrolling', () => {
  it('lays out content taller than the scroll view', async () => {
    const { ref, frame } = viewRefs()
    await render(
      <View ref={ref('outer')} layout={{ width: 100, height: 100 }}>
        <ScrollView>
          <ScrollViewContent ref={ref('content')}>
            <View layout={{ height: 400 }} />
          </ScrollViewContent>
        </ScrollView>
      </View>,
    )
    expect(frame('outer')).toEqual({ x: 0, y: 0, width: 100, height: 100 })
    expect(frame('content')).toEqual({ x: 0, y: 0, width: 100, height: 400 })
  })
})

describe('list', () => {
  it('renders the first rows of a large data source', async () => {
    const source = createListDataSource<{ row: { title: string } }>()
    source.replaceData(Array.from({ length: 500 }, (_, index) => ({ key: String(index), type: 'row', data: { title: `Row ${index}` } })))
    const rendered = new Set<string>()
    await render(
      <View layout={{ width: 200, height: 300 }}>
        <List
          dataSource={source}
          renderers={{ row: ({ item }) => {
            rendered.add(item.data.title)
            return <Text layout={{ height: 30 }}>{item.data.title}</Text>
          } }}
        />
      </View>,
    )
    await waitFor(() => expect(rendered.has('Row 0')).toBe(true))
    expect(rendered.has('Row 499')).toBe(false)
    source.release()
  })
})

describe('images', () => {
  it('creates, resizes, crops and encodes images', async () => {
    const image = ImageFactory.createBlankImage(8, 6, true, { r: 1, g: 0, b: 0, a: 1 })
    expect(image.width).toBe(8)
    expect(image.height).toBe(6)
    const pixels = image.toRawPixelData()
    expect(pixels.width).toBe(8)
    expect(pixels.buffer.byteLength).toBeGreaterThanOrEqual(8 * 6 * 3)
    const resized = image.resize(4, 3)
    expect([resized.width, resized.height]).toEqual([4, 3])
    const cropped = image.crop(1, 1, 5, 4)
    expect([cropped.width, cropped.height]).toEqual([4, 3])
    const encoded = await image.toEncodedImageDataAsync('png')
    expect(Array.from(new Uint8Array(encoded.buffer).slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
    const decoded = await ImageFactory.loadFromEncodedImageDataAsync(encoded.buffer)
    expect([decoded.width, decoded.height]).toEqual([8, 6])
  })
})

describe('platform', () => {
  it('selects the value for the running platform', () => {
    expect(Platform.select({ ios: 'ios', android: 'android', web: 'web' })).toBe(Platform.OS)
  })
})
