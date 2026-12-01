import './dom'
import { afterEach, describe, expect, test } from 'bun:test'
import { act, createRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { createListDataSource, GestureRecognizerState, Image, List, ScrollView, ScrollViewContent, TapGestureRecognizer, Text, TextInput, View, type ListRenderers, type TextInputRef, type ViewRef } from '../../src/index.web'
import { Application, ImageLoader, ViewController, type Label } from '../../src/hybrids.web'
import type { ImageView as ImageViewRef } from '../../src/specs/Image/ImageView.nitro'
import { TapGestureRecognizer as WebTapGestureRecognizer } from '../../src/web/gestures/recognizers'
import { WebView } from '../../src/web/hybrids/WebView'
import { RootLayoutContext } from '../../src/contexts/RootLayoutContext'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root | undefined

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value.')
  return value
}
let container: HTMLElement | undefined

async function mount(element: React.ReactNode): Promise<HTMLElement> {
  container = document.createElement('div')
  document.body.append(container)
  const current = createRoot(container)
  root = current
  await act(async () => current.render(<RootLayoutContext value={() => {}}>{element}</RootLayoutContext>))
  return container
}

afterEach(async () => {
  const current = root
  if (current !== undefined) await act(async () => current.unmount())
  container?.remove()
  root = undefined
})

describe('View', () => {
  test('renders one div with the base class and converted styles', async () => {
    const host = await mount(<View layout={{ flex: 1, padding: 4 }} style={{ background: 'red', cornerRadius: 6 }} />)
    const element = host.firstElementChild
    expect(element?.tagName).toBe('DIV')
    expect(element?.className).toBe('rn')
    expect(element?.getAttribute('style')).toMatch(/background-color: (#ff0000|rgb\(255, 0, 0\))/)
    expect(element?.getAttribute('style')).toContain('padding: 4px')
  })

  test('resolves refs to a native-compatible view that edits the element', async () => {
    const ref = createRef<ViewRef>()
    const host = await mount(<View ref={ref} />)
    const view = ref.current
    expect(view === null).toBe(false)
    if (view === null) return
    view.setBackgroundColor(0x336699ff)
    expect(view.backgroundColor).toBe(0x336699ff)
    view.opacity = 0.25
    expect(view.opacity).toBe(0.25)
    view.setTranslation(1, 2, 0)
    expect(view.translation).toEqual({ x: 1, y: 2, z: 0 })
    view.cornerRadius = 10
    view.maskedCorners = ['topLeft']
    expect(view.maskedCorners).toEqual(['topLeft'])
    expect(view.cornerRadius).toBe(10)
    view.setHidden(true)
    expect(host.querySelector('.rn')?.getAttribute('style')).toContain('visibility: hidden')
    view.isUserInteractionEnabled = false
    expect(view.isUserInteractionEnabled).toBe(false)
    expect(view.layoutNodePtr).toBe(0)
    expect(() => view.setBackgroundColor(0x1_0000_0000)).toThrow()
  })

  test('rotates around its center without changing the frame', async () => {
    const ref = createRef<ViewRef>()
    const host = await mount(<View ref={ref} style={{ rotate: 45 }} />)
    const element = required(host.querySelector<HTMLElement>('.rn'))
    const view = required(ref.current)
    expect(element.style.rotate).toBe('45deg')
    expect(view.rotation).toBe(45)
    view.setRotation(-90)
    expect(view.rotation).toBe(-90)
    view.setRotation(0)
    expect(element.style.rotate).toBe('')
    expect(view.rotation).toBe(0)
  })

  test('keeps the same ref callback across renders, so refs are not reattached', async () => {
    let attached = 0
    const ref = (view: ViewRef | null) => {
      if (view !== null) attached++
    }
    const element = <View ref={ref} />
    await mount(element)
    const current = root
    if (current === undefined) return
    await act(async () => current.render(<RootLayoutContext value={() => {}}><View ref={ref} layout={{ height: 3 }} /></RootLayoutContext>))
    expect(attached).toBe(1)
  })

  test('disables pointer events for its subtree', async () => {
    const host = await mount(<View isUserInteractionEnabled={false} />)
    expect(host.querySelector('.rn')?.getAttribute('style')).toContain('pointer-events: none')
  })

  test('attaches gesture recognizers and makes tap targets keyboard accessible', async () => {
    const tap = new TapGestureRecognizer()
    let taps = 0
    tap.onTap = (recognizer) => {
      taps++
      expect(recognizer.state).toBe(GestureRecognizerState.Ended)
    }
    const host = await mount(<View gestureRecognizers={() => [tap]} />)
    const element = host.querySelector('.rn')
    expect(element?.getAttribute('role')).toBe('button')
    expect(element?.getAttribute('tabindex')).toBe('0')
    expect(element?.classList.contains('rn-gesture')).toBe(true)
    element?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    element?.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
    expect(taps).toBe(1)
  })
})

describe('disabled interaction', () => {
  test('is announced on controls only, since native leaves decorative views alone', async () => {
    const loader = new ImageLoader(() => new Promise(() => {}))
    const tap = () => [new TapGestureRecognizer()]
    const host = await mount(
      <View>
        <View isUserInteractionEnabled={false} />
        <Image image={loader} isUserInteractionEnabled={false} />
        <Text isUserInteractionEnabled={false}>Decorative</Text>
        <View isUserInteractionEnabled={false} gestureRecognizers={tap} />
        <ScrollView isUserInteractionEnabled={false} gestureRecognizers={tap}>
          <ScrollViewContent isUserInteractionEnabled={false} gestureRecognizers={tap} />
        </ScrollView>
        <Image image={loader} isUserInteractionEnabled={false} gestureRecognizers={tap} />
        <Text isUserInteractionEnabled={false} gestureRecognizers={tap}>Button</Text>
        <TextInput isUserInteractionEnabled={false} />
        <View isUserInteractionEnabled gestureRecognizers={tap} />
      </View>,
    )
    expect(Array.from(host.querySelectorAll('[aria-disabled="true"]'), (element) => element.className)).toEqual([
      'rn rn-gesture',
      'rn rn-scroll rn-gesture',
      'rn rn-scroll-content rn-gesture',
      'rn rn-image rn-gesture',
      'rn rn-text rn-gesture',
      'rn rn-input',
    ])
  })

  test('follows imperative changes through refs', async () => {
    const view = createRef<ViewRef>()
    const input = createRef<TextInputRef>()
    const decorative = createRef<ViewRef>()
    const host = await mount(
      <View>
        <View ref={view} gestureRecognizers={() => [new TapGestureRecognizer()]} />
        <View ref={decorative} />
        <TextInput ref={input} />
      </View>,
    )
    const [, tapTarget, plain] = Array.from(host.querySelectorAll('div.rn'))
    const field = host.querySelector('input')
    if (view.current !== null) view.current.isUserInteractionEnabled = false
    if (decorative.current !== null) decorative.current.isUserInteractionEnabled = false
    if (input.current !== null) input.current.isUserInteractionEnabled = false
    expect(tapTarget?.getAttribute('aria-disabled')).toBe('true')
    expect(plain?.hasAttribute('aria-disabled')).toBe(false)
    expect(field?.tabIndex).toBe(-1)
    expect(field?.getAttribute('aria-disabled')).toBe('true')
    if (view.current !== null) view.current.isUserInteractionEnabled = true
    if (input.current !== null) input.current.isUserInteractionEnabled = true
    expect(tapTarget?.hasAttribute('aria-disabled')).toBe(false)
    expect(field?.hasAttribute('tabindex')).toBe(false)
    expect(field?.hasAttribute('aria-disabled')).toBe(false)
  })

  test('does not depend on whether interaction or gestures are set first', async () => {
    const ref = createRef<ViewRef>()
    const host = await mount(<View ref={ref} />)
    const view = required(ref.current)
    const element = host.querySelector('.rn')
    view.isUserInteractionEnabled = false
    expect(element?.hasAttribute('aria-disabled')).toBe(false)
    view.setGestureRecognizers([new TapGestureRecognizer()])
    expect(element?.getAttribute('aria-disabled')).toBe('true')
    view.setGestureRecognizers([])
    expect(element?.hasAttribute('aria-disabled')).toBe(false)
  })

  test('keeps a disabled tap target from activating with keys until it is enabled again', async () => {
    const tap = new TapGestureRecognizer()
    let taps = 0
    tap.onTap = () => taps++
    const gestures = () => [tap]
    const press = (element: Element | null) => {
      element?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      element?.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
    }
    const host = await mount(<Text isUserInteractionEnabled={false} gestureRecognizers={gestures}>Lap</Text>)
    const element = host.querySelector('.rn')
    expect(element?.getAttribute('role')).toBe('button')
    press(element)
    expect(taps).toBe(0)
    const current = root
    if (current === undefined) throw new Error('Expected a root.')
    await act(async () => current.render(<RootLayoutContext value={() => {}}><Text isUserInteractionEnabled gestureRecognizers={gestures}>Lap</Text></RootLayoutContext>))
    expect(element?.hasAttribute('aria-disabled')).toBe(false)
    press(element)
    expect(taps).toBe(1)
  })

  test('removes a text input from the tab order, and restores it when enabled', async () => {
    const host = await mount(<TextInput isUserInteractionEnabled={false} />)
    const input = host.querySelector('input')
    expect(input?.tabIndex).toBe(-1)
    const current = root
    if (current === undefined) throw new Error('Expected a root.')
    await act(async () => current.render(<RootLayoutContext value={() => {}}><TextInput /></RootLayoutContext>))
    expect(host.querySelector('input')).toBe(input)
    expect(input?.hasAttribute('tabindex')).toBe(false)
    expect(input?.hasAttribute('aria-disabled')).toBe(false)
  })
})

describe('gesture props', () => {
  test('keep in-flight gestures when only the ref callback changes', async () => {
    const tap = new WebTapGestureRecognizer()
    const factory = () => [tap]
    let refs = 0
    await mount(<View ref={(view) => { if (view !== null) refs++ }} gestureRecognizers={factory} />)
    const current = root
    if (current === undefined) return
    const element = container?.querySelector('.rn')
    if (element === null || element === undefined) throw new Error('missing view')
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: 1, clientY: 1 }))
    await act(async () => current.render(<RootLayoutContext value={() => {}}><View ref={(view) => { if (view !== null) refs++ }} gestureRecognizers={factory} /></RootLayoutContext>))
    expect(refs).toBe(2)
    expect(tap.session === undefined).toBe(false)
    expect(tap.view === undefined).toBe(false)
  })
})

describe('Text', () => {
  test('lets touches through unless it has gestures or interaction is enabled', async () => {
    const tap = () => [new TapGestureRecognizer()]
    const ref = createRef<Label>()
    const host = await mount(
      <View>
        <Text>plain</Text>
        <Text isUserInteractionEnabled>interactive</Text>
        <Text isUserInteractionEnabled={false} gestureRecognizers={tap}>disabled</Text>
        <Text ref={ref} gestureRecognizers={tap}>gestures</Text>
      </View>,
    )
    const [plain, interactive, disabled] = [...host.querySelectorAll('.rn-text')]
    expect(plain?.getAttribute('style') ?? '').not.toContain('pointer-events')
    expect(interactive?.getAttribute('style')).toContain('pointer-events: inherit')
    expect(disabled?.getAttribute('style')).toContain('pointer-events: none')
    const label = ref.current
    expect(label?.isUserInteractionEnabled).toBe(true)
    if (label !== null) label.isUserInteractionEnabled = false
    expect(label?.isUserInteractionEnabled).toBe(false)
    if (label !== null) label.isUserInteractionEnabled = true
    expect(label?.isUserInteractionEnabled).toBe(true)
  })

  test('line limits keep layout clipping and follow later React updates', async () => {
    const ref = createRef<Label>()
    const tree = (lines: number) => <Text ref={ref} layout={{ overflow: 'hidden', maxHeight: 100 }} numberOfLines={lines} ellipsizeMode="clip">text</Text>
    const host = await mount(tree(3))
    const element = host.querySelector<HTMLElement>('.rn-text')
    const label = ref.current
    if (element === null || label === null) throw new Error('missing text')
    expect(label.numberOfLines).toBe(3)
    expect(label.ellipsizeMode).toBe('clip')
    const overflow = element.style.overflow
    label.lineHeight = 20
    expect(element.style.overflow).toBe(overflow)
    expect(element.style.getPropertyValue('--rn-max-height')).toBe('100px')
    expect(element.style.getPropertyValue('--rn-text-max-height')).toBe('3lh')
    await act(async () => root?.render(<RootLayoutContext value={() => {}}>{tree(1)}</RootLayoutContext>))
    expect(element.isConnected).toBe(true)
    expect(label.numberOfLines).toBe(1)
    label.ellipsizeMode = 'tail'
    expect(label.numberOfLines).toBe(1)
    expect(label.ellipsizeMode).toBe('tail')
    expect(element.style.getPropertyValue('--rn-text-clamp')).toBe('1')
    expect(element.style.getPropertyValue('--rn-text-max-height')).toBe('')
    label.numberOfLines = 0
    expect(label.numberOfLines).toBe(0)
    expect(element.style.overflow).toBe(overflow)
    expect(element.style.getPropertyValue('--rn-max-height')).toBe('100px')
    expect(element.style.getPropertyValue('--rn-text-overflow')).toBe('')
  })

  test('renders children and typography, and exposes them through the label ref', async () => {
    const ref = createRef<Label>()
    const host = await mount(<Text ref={ref} fontSize={20} fontWeight="bold" color="green" lineHeight={22} numberOfLines={2} ellipsizeMode="clip">{['Hello', ' world']}</Text>)
    expect(host.textContent).toBe('Hello world')
    const label = ref.current
    expect(label?.text).toBe('Hello world')
    expect(label?.fontSize).toBe(20)
    expect(label?.fontWeight).toBe('bold')
    expect(label?.color).toBe(0x008000ff)
    expect(label?.numberOfLines).toBe(2)
    expect(label?.ellipsizeMode).toBe('clip')
    expect(label?.lineHeight).toBe(22)
  })
})

describe('ScrollView', () => {
  test('shows and hides scroll indicators without replacing classes that gestures add', async () => {
    const tap = () => [new TapGestureRecognizer()]
    const host = await mount(
      <ScrollView showsVerticalScrollIndicator={false} gestureRecognizers={tap}>
        <ScrollViewContent><View layout={{ height: 1000 }} /></ScrollViewContent>
      </ScrollView>,
    )
    const scroller = required(host.querySelector('.rn-scroll'))
    expect([...scroller.classList]).toEqual(['rn', 'rn-scroll', 'rn-gesture', 'rn-hide-scrollbar-y'])
    const current = required(root)
    await act(async () => current.render(
      <RootLayoutContext value={() => {}}>
        <ScrollView showsHorizontalScrollIndicator={false} gestureRecognizers={tap}>
          <ScrollViewContent><View layout={{ height: 1000 }} /></ScrollViewContent>
        </ScrollView>
      </RootLayoutContext>,
    ))
    expect([...scroller.classList]).toEqual(['rn', 'rn-scroll', 'rn-gesture', 'rn-hide-scrollbar-x'])
  })
})

describe('TextInput', () => {
  test('starts with the default value and edits through its ref', async () => {
    const ref = createRef<TextInputRef>()
    const changes: string[] = []
    await mount(<TextInput ref={ref} defaultValue="abc" placeholder="Name" onTextChanged={(change) => changes.push(change.text)} />)
    const input = ref.current
    expect(input?.text).toBe('abc')
    expect(input?.placeholder).toBe('Name')
    input?.setText('xyz')
    expect(input?.text).toBe('xyz')
    expect(changes).toEqual([])
  })

  test('throws when multiline changes without a new key', async () => {
    await mount(<TextInput />)
    const current = root
    if (current === undefined) return
    let error: unknown
    const original = console.error
    console.error = () => {}
    try {
      await act(async () => current.render(<RootLayoutContext value={() => {}}><TextInput multiline /></RootLayoutContext>))
    } catch (caught) {
      error = caught
    } finally {
      console.error = original
    }
    expect(String(error)).toContain('Changing TextInput.multiline requires a new React key.')
  })
})

describe('Image', () => {
  test('displays a loaded image as the element background', async () => {
    const loader = new ImageLoader(async () => ({ resourceName: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E' }))
    const host = await mount(<Image image={loader} resizeMode="contain" layout={{ width: 10, height: 10 }} />)
    const element = host.querySelector('.rn-image')
    expect(element?.getAttribute('style')).toContain('background-size: contain')
  })

  test('keeps the image when the background color changes, and clears it when the image changes', async () => {
    const ref = createRef<ImageViewRef>()
    const first = new ImageLoader(async () => ({ resourceName: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E' }))
    await mount(<Image ref={ref} image={first} layout={{ width: 10, height: 10 }} />)
    const element = container?.querySelector<HTMLElement>('.rn-image')
    if (element === null || element === undefined) throw new Error('missing image')
    element.style.backgroundImage = 'url("shown.png")'
    ref.current?.setBackgroundColor(0xff0000ff)
    expect(element.style.backgroundImage).toContain('shown.png')
    const second = new ImageLoader(() => new Promise(() => {}))
    if (ref.current !== null) ref.current.image = second
    expect(element.style.backgroundImage).toBe('')
  })

  test('tints the image through its alpha, from props and through the ref', async () => {
    const ref = createRef<ImageViewRef>()
    const loader = new ImageLoader(() => new Promise(() => {}))
    const host = await mount(<Image ref={ref} image={loader} resizeMode="contain" style={{ tintColor: 'red' }} />)
    const element = required(host.querySelector<HTMLElement>('.rn-image'))
    expect(element.hasAttribute('data-rn-tinted')).toBe(true)
    expect(element.style.getPropertyValue('--rn-tint')).toBe('#ff0000')
    expect(element.style.getPropertyValue('--rn-image-size')).toBe('contain')
    ref.current?.setTintColor(undefined)
    expect(element.hasAttribute('data-rn-tinted')).toBe(false)
    expect(element.style.getPropertyValue('--rn-tint')).toBe('')
    ref.current?.setTintColor(0x00ff0080)
    expect(element.style.getPropertyValue('--rn-tint')).toBe('#00ff0080')
    expect(() => ref.current?.setTintColor(Number.NaN)).toThrow()
  })

  test('creates views imperatively through Application', () => {
    const view = Application.createView()
    view.setBackgroundColor(0xff0000ff)
    expect(view.backgroundColor).toBe(0xff0000ff)
    expect(Application.supportsShadows).toBe(true)
  })
})

describe('keyboard inset', () => {
  test('reports the view covered below the visual viewport, less the safe area, and ignores pinch zoom', () => {
    const viewport = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
    const controller = new ViewController()
    WebView.from(controller.view).element.getBoundingClientRect = () => new DOMRect(0, 0, 390, 844)
    const insets: number[] = []
    const subscription = controller.addOnKeyboardInsetChangedListener((inset) => insets.push(inset))
    expect(controller.keyboardInset).toBe(0)
    const element = WebView.from(controller.view).element
    let measured = 0
    element.getBoundingClientRect = () => {
      measured++
      return new DOMRect(0, 0, 390, 844)
    }
    expect(controller.keyboardInset).toBe(0)
    expect(measured).toBe(0)
    viewport.height = 544
    viewport.dispatchEvent(new Event('resize'))
    viewport.scale = 2
    viewport.dispatchEvent(new Event('resize'))
    subscription.remove()
    viewport.scale = 1
    viewport.dispatchEvent(new Event('resize'))
    Reflect.deleteProperty(window, 'visualViewport')
    expect(insets).toEqual([300, 0])
    expect(measured).toBe(1)
  })
})

describe('List anchors', () => {
  type Rows = { row: { title: string } }
  const renderers: ListRenderers<Rows> = { row: ({ item }) => <Text>{item.data.title}</Text> }
  const rows = (keys: number[]) => keys.map((key) => ({ key: String(key), type: 'row' as const, data: { title: `Row ${key}` } }))

  test('aligns the anchored row until the user scrolls, and a new alignment anchors again', async () => {
    // happy-dom has no layout: the list would treat itself as hidden, and rows would measure 0 points tall.
    const { getClientRects, getBoundingClientRect } = Element.prototype
    Object.defineProperty(Element.prototype, 'getClientRects', { configurable: true, value: () => [new DOMRect(0, 0, 1, 1)] })
    Object.defineProperty(Element.prototype, 'getBoundingClientRect', { configurable: true, value: () => new DOMRect(0, 0, 100, 50) })
    const source = createListDataSource<Rows>()
    source.replaceData(rows(Array.from({ length: 100 }, (_, index) => index)))
    const host = await mount(<List dataSource={source} renderers={renderers} estimatedItemSize={50} anchorItem={{ type: 'row', key: '40' }} />)
    const scroller = required(host.querySelector<HTMLElement>('.rn-scroll'))
    expect(scroller.scrollTop).toBe(2000)
    scroller.dispatchEvent(new WheelEvent('wheel', { deltaY: 10 }))
    await act(async () => source.replaceData(rows([-5, -4, -3, -2, -1, ...Array.from({ length: 100 }, (_, index) => index)])))
    expect(scroller.scrollTop).toBe(2000)
    const current = required(root)
    await act(async () => current.render(
      <RootLayoutContext value={() => {}}>
        <List dataSource={source} renderers={renderers} estimatedItemSize={50} anchorItem={{ type: 'row', key: '40', alignment: 1 }} />
      </RootLayoutContext>,
    ))
    expect(scroller.scrollTop).toBe(2300)
    Object.defineProperty(Element.prototype, 'getClientRects', { configurable: true, value: getClientRects })
    Object.defineProperty(Element.prototype, 'getBoundingClientRect', { configurable: true, value: getBoundingClientRect })
  })
})
