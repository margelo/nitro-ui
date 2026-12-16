import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test'
import { createElement, type ReactNode } from 'react'
import type { HybridObject } from 'nitro-core'
import type {
  ColorSchemeName,
  ColorSchemeOverride,
  Corner,
  CornerCurve,
  EdgeInsets,
  EllipsizeMode,
  FontWeight,
  ListenerSubscription,
  Size,
  TextAlignment,
  ViewSpec as NativeView,
  ViewController,
  Window,
} from 'nitro-ui-renderer'
import type { Frame } from '../../nitro-ui-renderer/src/specs/Frame'
import type { GestureRecognizer } from '../../nitro-ui-renderer/src/specs/Gestures/GestureRecognizer.nitro'
import type { BoxShadowOptions, ContainerView, LinearGradientOptions } from '../../nitro-ui-renderer/src/specs/ContainerView.nitro'
import type { Screen } from '../../nitro-ui-renderer/src/specs/Screen.nitro'

// Minimal fake native host for end-to-end renderer + nitro-ui-css tests.
let nextNode = 1
const layoutPropsByNode = new Map<number, Record<string, unknown>>()
const createdViews: FakeView[] = []

function recordLayout(node: number, key: string, value: unknown): void {
  const existing = layoutPropsByNode.get(node) ?? {}
  existing[key] = value
  layoutPropsByNode.set(node, existing)
}

const layoutChildrenByNode = new Map<number, number[]>()

function childrenOf(node: number): number[] {
  let list = layoutChildrenByNode.get(node)
  if (list === undefined) {
    list = []
    layoutChildrenByNode.set(node, list)
  }
  return list
}

const layoutImpl: Record<string, unknown> = {
  NLColumn: 0,
  NLColumnReverse: 1,
  NLRow: 2,
  NLRowReverse: 3,
  NLNoWrap: 0,
  NLWrap: 1,
  NLWrapReverse: 2,
  NLAlignAuto: 0,
  NLAlignStart: 1,
  NLAlignCenter: 2,
  NLAlignEnd: 3,
  NLAlignStretch: 4,
  NLAlignBaseline: 5,
  NLJustifyStart: 0,
  NLJustifyCenter: 1,
  NLJustifyEnd: 2,
  NLJustifySpaceBetween: 3,
  NLJustifySpaceAround: 4,
  NLJustifySpaceEvenly: 5,
  NLAbsolute: 2,
  NLRelative: 1,
  NLStatic: 0,
  NLOverflowVisible: 0,
  NLOverflowHidden: 1,
  NLOverflowScroll: 2,
  NLPoint: 0,
  NLPercent: 1,
  NLLeft: 0,
  NLTop: 1,
  NLRight: 2,
  NLBottom: 3,
  NLNullNode() { return 0 },
  NLNodeFromHandle(handle: number) { return handle },
  NLNodeGetHandle(node: number) { return node },
  NLChildCount(node: number) { return childrenOf(node).length },
  NLFirstChild(node: number) { return childrenOf(node)[0] ?? 0 },
  NLAppendChild(parent: number, child: number) {
    childrenOf(parent).push(child)
  },
  NLInsertBefore(parent: number, child: number, before: number) {
    const list = childrenOf(parent)
    const idx = list.indexOf(before)
    list.splice(idx < 0 ? list.length : idx, 0, child)
  },
  NLRemoveChild(parent: number, child: number) {
    const list = childrenOf(parent)
    const idx = list.indexOf(child)
    if (idx >= 0) list.splice(idx, 1)
  },
  NLSolve() {},
  NLApplyLayout() {},
  NLSetHidden() {},
  NLSetFlexGrow(node: number, value: number) { recordLayout(node, 'flexGrow', value) },
  NLSetFlexShrink(node: number, value: number) { recordLayout(node, 'flexShrink', value) },
  NLSetFlexBasis(node: number, value: number) { recordLayout(node, 'flexBasis', value) },
  NLSetFlexDirection(node: number, value: number) { recordLayout(node, 'flexDirection', value) },
  NLSetWidth(node: number, value: number, unit: number) { recordLayout(node, 'width', { value: value, unit: unit }) },
  NLSetHeight(node: number, value: number, unit: number) { recordLayout(node, 'height', { value: value, unit: unit }) },
  NLSetRowGap(node: number, value: number, unit: number) { recordLayout(node, 'rowGap', { value: value, unit: unit }) },
  NLSetColumnGap(node: number, value: number, unit: number) { recordLayout(node, 'columnGap', { value: value, unit: unit }) },
  NLSetPadding(node: number, edge: number, value: number, unit: number) {
    recordLayout(node, `padding:${edge}`, { value: value, unit: unit })
  },
  NLSetMargin(node: number, edge: number, value: number, unit: number) {
    recordLayout(node, `margin:${edge}`, { value: value, unit: unit })
  },
  NLSetBorder(node: number, edge: number, value: number) {
    recordLayout(node, `border:${edge}`, value)
  },
}

const layoutMock = new Proxy(layoutImpl, {
  get(target, property): unknown {
    if (property in target) return Reflect.get(target, property)
    if (typeof property === 'string' && property.startsWith('NLSet')) return () => {}
    return property
  },
})

const originalLayout = Object.getOwnPropertyDescriptor(globalThis, 'nitroLayout')
Object.defineProperty(globalThis, 'nitroLayout', { value: layoutMock, configurable: true })

const originalNitroProxy = Object.getOwnPropertyDescriptor(globalThis, 'NitroModulesProxy')
const hybridClasses: Record<string, unknown> = {}
Object.defineProperty(globalThis, 'NitroModulesProxy', {
  value: {
    getHybridClass(name: string): unknown {
      const registered = hybridClasses[name]
      if (registered !== undefined) return registered
      return class UnusedHybrid {}
    },
    getHybridObject(name: string): unknown {
      return hybridClasses[name]
    },
  },
  configurable: true,
})

afterAll(() => {
  if (originalLayout === undefined) {
    Reflect.deleteProperty(globalThis, 'nitroLayout')
  } else {
    Object.defineProperty(globalThis, 'nitroLayout', originalLayout)
  }
  if (originalNitroProxy === undefined) {
    Reflect.deleteProperty(globalThis, 'NitroModulesProxy')
  } else {
    Object.defineProperty(globalThis, 'NitroModulesProxy', originalNitroProxy)
  }
})

class FakeView implements ContainerView {
  clipsToBounds = false
  readonly layoutNodePtr = nextNode++
  frame: Frame = { x: 0, y: 0, width: 390, height: 844 }
  children: FakeView[] = []
  backgroundColor?: number
  backgroundGradient?: LinearGradientOptions
  boxShadows?: BoxShadowOptions[]
  borderWidth?: number
  borderColor?: number
  opacity = 1
  cornerRadius = 0
  cornerCurve: CornerCurve = 'circular'
  maskedCorners: Corner[] = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight']
  safeAreaInsets: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 }
  translation = { x: 0, y: 0, z: 0 }
  scale = { x: 1, y: 1, z: 1 }
  rotation = 0
  isUserInteractionEnabled = true

  constructor(readonly kind: string) {
    createdViews.push(this)
  }
  appendChild(value: NativeView) {
    if (value instanceof FakeView) this.children.push(value)
  }
  insertBefore(value: NativeView, before: NativeView) {
    if (value instanceof FakeView && before instanceof FakeView) {
      const idx = this.children.indexOf(before)
      this.children.splice(idx < 0 ? this.children.length : idx, 0, value)
    }
  }
  removeChild(value: NativeView) {
    this.children = this.children.filter((candidate) => candidate !== value)
  }
  getFrame() { return this.frame }
  getFrameInWindow() { return this.frame }
  setFrame(value: Frame) { this.frame = value }
  setHidden(_hidden: boolean) {}
  setBackgroundColor(value?: number) { this.backgroundColor = value }
  setBackgroundGradient(options: LinearGradientOptions) { this.backgroundGradient = options }
  setBoxShadows(shadows: BoxShadowOptions[], _renderEffectOnAndroid: boolean) { this.boxShadows = shadows }
  setBorderColor(value?: number) { this.borderColor = value }
  setTranslation(x: number, y: number, z: number) { this.translation = { x: x, y: y, z: z } }
  setScale(x: number, y: number, z: number) { this.scale = { x: x, y: y, z: z } }
  setRotation(degrees: number) { this.rotation = degrees }
  setGestureRecognizers(_recognizers?: GestureRecognizer[]) {}
  afterUpdate() {}
  animate(): never { throw new Error('Unused in test') }
  animateSpring(): never { throw new Error('Unused in test') }
  equals(other: HybridObject): boolean { return other === this }
  dispose() {}
}

class FakeLabel extends FakeView {
  text?: string
  color = 0x000000ff
  fontSize = 17
  fontWeight: FontWeight = 'regular'
  font?: string
  lineHeight?: number
  textAlign?: TextAlignment
  numberOfLines = 0
  ellipsizeMode: EllipsizeMode = 'tail'
  readonly iosRenderer = 'label'
  readonly lineCount = 1
  constructor() { super('text') }
}

class FakeScreen implements Screen {
  size: Size = { width: 390, height: 844 }
  displayScale = 3
  brightness = 1
  equals(other: HybridObject): boolean { return other === this }
  dispose() {}
}

class FakeWindow implements Window {
  readonly screen: Screen = new FakeScreen()
  private currentSize: Size
  readonly listeners = new Set<(size: Size) => void>()

  constructor(initialSize: Size) {
    this.currentSize = initialSize
  }
  get size(): Size {
    return { width: this.currentSize.width, height: this.currentSize.height }
  }
  addOnSizeChangedListener(listener: (size: Size) => void): ListenerSubscription {
    this.listeners.add(listener)
    return { remove: () => { this.listeners.delete(listener) } }
  }
  resize(next: Size) {
    this.currentSize = next
    for (const listener of [...this.listeners]) listener(next)
  }
  makeKeyAndVisible() {}
  showSplashScreen(_resourceName: string) {}
  hideSplashScreen() {}
  equals(other: HybridObject): boolean { return other === this }
  dispose() {}
}

class FakeViewController implements ViewController {
  readonly view = new FakeView('vc-root')
  readonly keyboardInset = 0
  readonly safeAreaListeners = new Set<(insets: EdgeInsets) => void>()

  setSafeAreaInsets(next: EdgeInsets) {
    this.view.safeAreaInsets = next
    for (const listener of [...this.safeAreaListeners]) listener(next)
  }
  addOnKeyboardInsetChangedListener(): ListenerSubscription { return { remove: () => {} } }
  addOnSafeAreaInsetsChangedListener(listener: (insets: EdgeInsets) => void): ListenerSubscription {
    this.safeAreaListeners.add(listener)
    return { remove: () => { this.safeAreaListeners.delete(listener) } }
  }
  addOnSizeChangedListener(): ListenerSubscription { return { remove: () => {} } }
  present() {}
  dismiss() {}
  addOnKeyPressedListener(): ListenerSubscription { return { remove: () => {} } }
  equals(other: HybridObject): boolean { return other === this }
  dispose() {}
}

// Fake Appearance module so Appearance.getColorScheme() / listeners work in Bun tests.
let systemScheme: ColorSchemeName = 'light'
const appearanceListeners = new Set<(scheme: ColorSchemeName) => void>()
function setSystemColorScheme(next: ColorSchemeName) {
  systemScheme = next
  for (const listener of [...appearanceListeners]) listener(next)
}

class FakeNativeAppearance {
  getColorScheme(): ColorSchemeName { return systemScheme }
  addOnColorSchemeChangedListener(listener: (scheme: ColorSchemeName) => void): ListenerSubscription {
    appearanceListeners.add(listener)
    return { remove: () => { appearanceListeners.delete(listener) } }
  }
  setColorScheme(override: ColorSchemeOverride) {
    if (override === 'light' || override === 'dark') setSystemColorScheme(override)
  }
}

hybridClasses['renderer.Application'] = { createView: () => new FakeView('view') }
hybridClasses['renderer.Label'] = FakeLabel
hybridClasses['renderer.Appearance'] = FakeNativeAppearance

let platformOS: 'ios' | 'android' = 'android'
mock.module('nitro-ui-runtime', () => ({
  addConsoleWarningAndErrorListener: () => () => {},
}))
mock.module('nitro-ui-core', () => ({
  Platform: {
    get OS() {
      return platformOS
    },
  },
  AnimationFrameScheduler: class FakeAnimationFrameScheduler {},
  Logger: { debug() {}, info() {}, warn() {}, error() {} },
  Performance: class FakePerformance {},
  Timers: class FakeTimers {},
}))

const { createNitroRenderer } = await import('../../nitro-ui-renderer/src/NitroRendererHostConfig')
const { RootProviders } = await import('../../nitro-ui-renderer/src/testing')
const rendererModule = await import('nitro-ui-renderer')
const { View, Text } = rendererModule
const { defineThemes, defineStyles, useStyles, safeArea, StyleDep } = await import('../src/index')

function flushTasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function mountApp(options: { window?: FakeWindow; controller?: FakeViewController } = {}) {
  const root = new FakeView('root')
  const nitroRenderer = createNitroRenderer(root)
  const reconciler = nitroRenderer.reconciler
  let capturedError: unknown
  const capture = (error: unknown) => {
    if (capturedError === undefined) capturedError = error
  }
  const fiber = reconciler.createContainer(
    { rootView: root },
    1,
    null,
    false,
    false,
    'test',
    capture,
    capture,
    capture,
    () => {},
    null,
  )
  return {
    root: root,
    renderer: nitroRenderer,
    render(content: ReactNode) {
      capturedError = undefined
      const element = (
        <RootProviders
          renderer={{ flushSync: nitroRenderer.flushSync, createPortal: nitroRenderer.createPortal }}
          viewController={options.controller}
          window={options.window}
        >
          {content}
        </RootProviders>
      )
      reconciler.updateContainerSync(element, fiber, null, null)
      reconciler.flushSyncWork()
      if (capturedError !== undefined) {
        throw capturedError
      }
    },
    unmount() {
      reconciler.updateContainerSync(null, fiber, null, null)
      reconciler.flushSyncWork()
      reconciler.flushPassiveEffects()
    },
  }
}

beforeEach(() => {
  createdViews.length = 0
  layoutPropsByNode.clear()
  layoutChildrenByNode.clear()
  systemScheme = 'light'
  appearanceListeners.clear()
  platformOS = 'android'
})

describe('nitro-ui-css + renderer COMPILED_STYLE routing', () => {
  it('compiles static styles once with StyleDep.None, zero hooks, and pre-packed colors', () => {
    const staticStyles = defineStyles({
      box: {
        flex: 1,
        padding: 16,
        backgroundColor: '#ff0000',
        borderRadius: 12,
      },
      label: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#112233',
      },
    })

    expect(staticStyles.__deps).toBe(StyleDep.None)
    expect(staticStyles.__static).toBeDefined()
    expect(staticStyles.__static?.box[rendererModule.COMPILED_STYLE]).toBe(true)
    expect(staticStyles.__static?.box.style?.background).toBe(0xff0000ff)
    expect(staticStyles.__static?.box.style?.cornerRadius).toBe(12)
    expect(staticStyles.__static?.box.layout?.flex).toBe(1)
    expect(staticStyles.__static?.label.text?.color).toBe(0x112233ff)

    // Works without Window, ViewController, or ThemeProvider!
    const host = mountApp()
    let seenBox: unknown
    function StaticScreen() {
      const s = useStyles(staticStyles)
      seenBox = s.box
      return (
        <View style={s.box}>
          <Text style={s.label}>Hello</Text>
        </View>
      )
    }

    host.render(<StaticScreen />)
    expect(seenBox).toBe(staticStyles.__static?.box)

    const view = host.root.children[0]
    expect(view).toBeInstanceOf(FakeView)
    expect(view?.backgroundColor).toBe(0xff0000ff)
    expect(view?.cornerRadius).toBe(12)
    expect(layoutPropsByNode.get(view?.layoutNodePtr ?? -1)?.flexGrow).toBe(1)

    const label = view?.children[0]
    expect(label).toBeInstanceOf(FakeLabel)
    if (label instanceof FakeLabel) {
      expect(label.fontSize).toBe(20)
      expect(label.fontWeight).toBe('bold')
      expect(label.color).toBe(0x112233ff)
      expect(label.text).toBe('Hello')
    }

    host.unmount()
  })

  it('supports defineThemes, adaptive Appearance, global setTheme, and scoped ThemeProvider', async () => {
    const { ThemeProvider, useTheme, setTheme } = defineThemes({
      themes: {
        light: {
          colors: { bg: '#ffffff', surface: '#f4f4f5', text: '#1c1c1e', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
        dark: {
          colors: { bg: '#111113', surface: '#1c1c1e', text: '#f4f4f5', accent: '#0a84ff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      adaptive: true,
    })

    const styles = defineStyles((t) => ({
      panel: { backgroundColor: t.colors.bg },
      heading: { color: t.colors.text, fontSize: 18 },
    }))

    let pinnedRenders = 0
    function Panel({ track }: { track?: boolean }) {
      if (track) pinnedRenders += 1
      const s = useStyles(styles)
      const theme = useTheme()
      return (
        <View style={s.panel}>
          <Text style={s.heading}>{theme.colors.bg}</Text>
        </View>
      )
    }

    const host = mountApp()
    host.render(
      <View>
        <Panel />
        <ThemeProvider theme="dark">
          <Panel track />
        </ThemeProvider>
      </View>,
    )

    const outer = host.root.children[0]
    const globalPanel = outer?.children[0]
    const darkPanel = outer?.children[1]
    expect(globalPanel?.backgroundColor).toBe(0xffffffff)
    expect(darkPanel?.backgroundColor).toBe(0x111113ff)
    expect(pinnedRenders).toBe(1)

    // Adaptive Appearance change updates global panel, leaves pinned dark subtree untouched!
    setSystemColorScheme('dark')
    await flushTasks()
    expect(globalPanel?.backgroundColor).toBe(0x111113ff)
    expect(darkPanel?.backgroundColor).toBe(0x111113ff)
    expect(pinnedRenders).toBe(1)

    // Explicit setTheme('light') overrides system dark mode without re-rendering pinned subtree.
    setTheme('light')
    await flushTasks()
    expect(globalPanel?.backgroundColor).toBe(0xffffffff)
    expect(darkPanel?.backgroundColor).toBe(0x111113ff)
    expect(pinnedRenders).toBe(1)

    // setTheme('system') follows Appearance ('dark') again.
    setTheme('system')
    await flushTasks()
    expect(globalPanel?.backgroundColor).toBe(0x111113ff)

    host.unmount()
  })

  it('resolves mobile-first breakpoints and declarative safeArea tokens reactively', async () => {
    defineThemes({
      themes: {
        light: {
          colors: { bg: '#ffffff', surface: '#f4f4f5', text: '#1c1c1e', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      breakpoints: { sm: 0, md: 600, lg: 1024 },
      adaptive: false,
    })

    const styles = defineStyles((t) => ({
      screen: {
        flex: 1,
        paddingTop: safeArea.top.add(t.space.md),
        paddingBottom: safeArea.bottom,
        flexDirection: { sm: 'column', md: 'row' },
      },
    }))

    const window = new FakeWindow({ width: 390, height: 844 })
    const controller = new FakeViewController()
    controller.setSafeAreaInsets({ top: 44, right: 0, bottom: 34, left: 0 })

    function Screen() {
      const s = useStyles(styles)
      return <View style={s.screen} />
    }

    const host = mountApp({ window: window, controller: controller })
    host.render(<Screen />)

    const view = host.root.children[0]
    const nodePtr = view?.layoutNodePtr ?? -1
    expect(layoutPropsByNode.get(nodePtr)?.flexDirection).toBe(0) // NLColumn
    expect(layoutPropsByNode.get(nodePtr)?.['padding:1']).toEqual({ value: 60, unit: 0 }) // 44 + 16
    expect(layoutPropsByNode.get(nodePtr)?.['padding:3']).toEqual({ value: 34, unit: 0 })

    // Crossing sm -> lg inherits 'md' ('row') via mobile-first cascade!
    window.resize({ width: 1200, height: 800 })
    await flushTasks()
    expect(layoutPropsByNode.get(nodePtr)?.flexDirection).toBe(2) // NLRow

    // Safe-area inset update updates paddingTop live.
    controller.setSafeAreaInsets({ top: 20, right: 0, bottom: 0, left: 0 })
    await flushTasks()
    expect(layoutPropsByNode.get(nodePtr)?.['padding:1']).toEqual({ value: 36, unit: 0 })
    expect(layoutPropsByNode.get(nodePtr)?.['padding:3']).toEqual({ value: 0, unit: 0 })

    host.unmount()
  })

  it('supports pure variants, compoundVariants, defaultVariants, boolean variants, dynamic rules, and style arrays', () => {
    defineThemes({
      themes: {
        light: {
          colors: { bg: '#ffffff', surface: '#f4f4f5', text: '#1c1c1e', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      adaptive: false,
    })

    const styles = defineStyles((t) => ({
      card: {
        padding: t.space.md,
        borderRadius: t.radius.lg,
        variants: {
          intent: {
            surface: { backgroundColor: t.colors.surface },
            accent: { backgroundColor: t.colors.accent },
          },
          size: {
            sm: { padding: t.space.sm },
            lg: { padding: t.space.lg },
          },
          disabled: {
            true: { opacity: 0.4 },
            false: { opacity: 1 },
          },
        },
        compoundVariants: [
          { intent: 'accent', size: 'lg', style: { borderRadius: 20 } },
        ],
        defaultVariants: { intent: 'surface', size: 'lg' },
      },
      bar: (pct: number) => ({
        width: `${pct}%`,
      }),
    }))

    let firstAccentRef: unknown
    let secondAccentRef: unknown

    function VariantScreen({ pct }: { pct: number }) {
      const s = useStyles(styles)
      const a = s.card({ intent: 'accent', size: 'lg', disabled: true })
      const b = s.card({ intent: 'accent', size: 'lg', disabled: true })
      firstAccentRef = a
      secondAccentRef = b
      return (
        <View>
          <View style={s.card()} />
          <View style={a} />
          <View style={[s.bar(pct), pct === 100 && s.card({ intent: 'surface', size: 'sm' })]} />
        </View>
      )
    }

    const host = mountApp()
    host.render(<VariantScreen pct={50} />)

    // Variant calls with identical selection return the same frozen CompiledStyle reference!
    expect(firstAccentRef).toBe(secondAccentRef)

    const container = host.root.children[0]
    const defaultCard = container?.children[0]
    const accentLargeDisabled = container?.children[1]
    const barView = container?.children[2]

    // Default variants: surface + lg (borderRadius 16, padding 24)
    expect(defaultCard?.backgroundColor).toBe(0xf4f4f5ff)
    expect(defaultCard?.cornerRadius).toBe(16)
    expect(layoutPropsByNode.get(defaultCard?.layoutNodePtr ?? -1)?.['padding:1']).toEqual({ value: 24, unit: 0 })

    // Compound variant: accent + lg overrides borderRadius -> 20, boolean disabled -> opacity 0.4
    expect(accentLargeDisabled?.backgroundColor).toBe(0x007affff)
    expect(accentLargeDisabled?.cornerRadius).toBe(20)
    expect(accentLargeDisabled?.opacity).toBe(0.4)

    // Dynamic rule + false conditional in array
    expect(layoutPropsByNode.get(barView?.layoutNodePtr ?? -1)?.width).toEqual({ value: 50, unit: 1 })
    expect(barView?.backgroundColor).toBeUndefined()

    // Update pct -> 100 activates conditional style in array
    host.render(<VariantScreen pct={100} />)
    expect(layoutPropsByNode.get(barView?.layoutNodePtr ?? -1)?.width).toEqual({ value: 100, unit: 1 })
    expect(barView?.backgroundColor).toBe(0xf4f4f5ff)

    host.unmount()
  })

  it('gives explicit layout and Text props deterministic precedence over compiled styles', () => {
    const styles = defineStyles({
      card: {
        padding: 16,
        flex: 1,
        backgroundColor: '#eeeeee',
      },
      heading: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#222222',
      },
    })

    function PrecedenceScreen({ overridePadding, overrideFontSize, withStyle }: {
      overridePadding?: number
      overrideFontSize?: number
      withStyle: boolean
    }) {
      const s = useStyles(styles)
      return (
        <View
          layout={overridePadding === undefined ? undefined : { padding: overridePadding }}
          style={withStyle ? s.card : undefined}
        >
          <Text fontSize={overrideFontSize} style={withStyle ? s.heading : undefined}>Title</Text>
        </View>
      )
    }

    const host = mountApp()
    host.render(<PrecedenceScreen overridePadding={32} overrideFontSize={28} withStyle />)

    const view = host.root.children[0]
    const label = view?.children[0]
    // Explicit layout.padding (32) wins over s.card.layout.padding (16), even when layout precedes style!
    expect(layoutPropsByNode.get(view?.layoutNodePtr ?? -1)?.['padding:1']).toEqual({ value: 32, unit: 0 })
    expect(layoutPropsByNode.get(view?.layoutNodePtr ?? -1)?.flexGrow).toBe(1)

    if (label instanceof FakeLabel) {
      expect(label.fontSize).toBe(28)
      expect(label.fontWeight).toBe('bold')
      expect(label.color).toBe(0x222222ff)
    }

    // Removing explicit overrides restores compiled style values.
    host.render(<PrecedenceScreen withStyle />)
    expect(layoutPropsByNode.get(view?.layoutNodePtr ?? -1)?.['padding:1']).toEqual({ value: 16, unit: 0 })
    if (label instanceof FakeLabel) {
      expect(label.fontSize).toBe(20)
    }

    // Removing compiled style resets compiled text/visual properties cleanly.
    host.render(<PrecedenceScreen overrideFontSize={28} withStyle={false} />)
    expect(view?.backgroundColor).toBeUndefined()
    if (label instanceof FakeLabel) {
      expect(label.fontSize).toBe(28)
      expect(label.fontWeight).toBe('regular')
      expect(label.color).toBe(0x000000ff)
    }

    host.unmount()
  })

  it('chains safeArea offsets immutably and rejects non-finite offsets in __DEV__', () => {
    const plus8 = safeArea.top.add(8)
    const plus12 = plus8.add(4)
    expect(safeArea.top.offset).toBe(0)
    expect(plus8.offset).toBe(8)
    expect(plus12.offset).toBe(12)
    expect(() => safeArea.top.add(Number.NaN)).toThrow()
    expect(() => safeArea.bottom.add(Number.POSITIVE_INFINITY)).toThrow()
  })

  it('validates defineThemes config and invalidates cached stylesheets across theme redefinitions', () => {
    expect(() => defineThemes({ themes: {} })).toThrow()
    expect(() =>
      defineThemes({
        themes: { light: { colors: { bg: '#ffffff' } } },
        // @ts-expect-error invalid initialTheme name
        initialTheme: 'missing',
      }),
    ).toThrow()

    const { setTheme } = defineThemes({
      themes: { light: { colors: { bg: '#ffffff' } } },
      adaptive: false,
    })
    expect(() => {
      // @ts-expect-error invalid setTheme name
      setTheme('missing')
    }).toThrow()

    expect(() =>
      defineThemes({
        themes: {
          light: {
            // @ts-expect-error functions are disallowed in theme tokens
            bad: () => '#fff',
          },
        },
      }),
    ).toThrow()

    // Calling defineThemes() again with new tokens under the same theme name invalidates cache.
    const styles = defineStyles((t) => ({
      box: { backgroundColor: t.colors.bg },
    }))
    defineThemes({
      themes: {
        light: {
          colors: { bg: '#111111', surface: '#111111', text: '#ffffff', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      adaptive: false,
    })
    const host = mountApp()
    function BoxScreen() {
      const s = useStyles(styles)
      return <View style={s.box} />
    }
    host.render(<BoxScreen />)
    expect(host.root.children[0]?.backgroundColor).toBe(0x111111ff)

    defineThemes({
      themes: {
        light: {
          colors: { bg: '#222222', surface: '#222222', text: '#ffffff', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      adaptive: false,
    })
    host.render(<BoxScreen />)
    expect(host.root.children[0]?.backgroundColor).toBe(0x222222ff)
    host.unmount()
  })

  it('supports safeArea inside breakpoint maps, breakpoints inside variants, and compound array conditions', async () => {
    defineThemes({
      themes: {
        light: {
          colors: { bg: '#ffffff', surface: '#f4f4f5', text: '#1c1c1e', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      breakpoints: { sm: 0, md: 600, lg: 1024 },
      adaptive: false,
    })

    const styles = defineStyles({
      panel: {
        paddingTop: { sm: safeArea.top, md: safeArea.top.add(16) },
        variants: {
          tone: {
            neutral: { backgroundColor: '#eeeeee' },
            brand: { backgroundColor: '#007aff' },
            danger: { backgroundColor: '#ff3b30' },
          },
          compact: {
            true: { paddingBottom: { sm: 4, md: 12 } },
            false: { paddingBottom: 20 },
          },
        },
        compoundVariants: [
          { tone: ['brand', 'danger'], compact: true, style: { borderRadius: 24 } },
        ],
        defaultVariants: { tone: 'neutral', compact: false },
      },
    })

    expect(styles.__deps).toBe(StyleDep.Breakpoint | StyleDep.SafeArea)

    const window = new FakeWindow({ width: 390, height: 844 })
    const controller = new FakeViewController()
    controller.setSafeAreaInsets({ top: 44, right: 0, bottom: 0, left: 0 })

    function PanelScreen() {
      const s = useStyles(styles)
      return <View style={s.panel({ tone: 'danger', compact: true })} />
    }

    const host = mountApp({ window: window, controller: controller })
    host.render(<PanelScreen />)

    const view = host.root.children[0]
    const nodePtr = view?.layoutNodePtr ?? -1
    expect(view?.cornerRadius).toBe(24)
    expect(layoutPropsByNode.get(nodePtr)?.['padding:1']).toEqual({ value: 44, unit: 0 })
    expect(layoutPropsByNode.get(nodePtr)?.['padding:3']).toEqual({ value: 4, unit: 0 })

    window.resize({ width: 700, height: 900 })
    await flushTasks()
    expect(layoutPropsByNode.get(nodePtr)?.['padding:1']).toEqual({ value: 60, unit: 0 })
    expect(layoutPropsByNode.get(nodePtr)?.['padding:3']).toEqual({ value: 12, unit: 0 })

    host.unmount()
  })

  it('pre-packs gradient, boxShadow, filter, borderColor, and handles alias overrides + nested style arrays', () => {
    const styles = defineStyles({
      card: {
        background: '#111111',
        cornerRadius: 8,
        borderColor: '#333333',
        boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 8, color: '#00000040' }],
        variants: {
          elevated: {
            true: {
              backgroundColor: '#ffffff',
              borderRadius: 16,
            },
          },
        },
      },
      gradient: {
        background: {
          type: 'linear-gradient',
          colors: ['#ff0000', '#0000ff'],
        },
      },
      icon: {
        tintColor: '#00ff00',
        filter: [{ dropShadow: { offsetX: 1, offsetY: 1, standardDeviation: 2, color: '#00000080' } }],
      },
    })

    const elevated = styles.__static?.card({ elevated: true })
    expect(elevated?.style?.background).toBe(0xffffffff)
    expect(elevated?.style?.cornerRadius).toBe(16)
    expect(elevated?.style?.borderColor).toBe(0x333333ff)
    expect(elevated?.style?.boxShadow?.[0]?.color).toBe(0x00000040)

    const gradientBg = styles.__static?.gradient.style?.background
    expect(typeof gradientBg === 'object' && gradientBg !== null && gradientBg.colors).toEqual([
      0xff0000ff,
      0x0000ffff,
    ])
    expect(styles.__static?.icon.style?.tintColor).toBe(0x00ff00ff)
    expect(styles.__static?.icon.style?.filter?.[0]?.dropShadow.color).toBe(0x00000080)

    // Nested style arrays + raw style overrides + transition to raw style.
    const host = mountApp()
    function ArrayScreen({ mode }: { mode: 'nested' | 'raw' }) {
      const s = useStyles(styles)
      if (mode === 'raw') {
        return <View style={{ background: '#00ff00', cornerRadius: 4 }} />
      }
      return (
        <View
          style={[
            [s.card(), false, null, undefined],
            [s.card({ elevated: true }), { opacity: 0.75 }],
          ]}
        />
      )
    }

    host.render(<ArrayScreen mode="nested" />)
    const view = host.root.children[0]
    expect(view?.backgroundColor).toBe(0xffffffff)
    expect(view?.cornerRadius).toBe(16)
    expect(view?.opacity).toBe(0.75)

    host.render(<ArrayScreen mode="raw" />)
    expect(view?.backgroundColor).toBe(0x00ff00ff)
    expect(view?.cornerRadius).toBe(4)
    expect(view?.opacity).toBe(1)

    host.unmount()
  })

  it('rejects safeArea and breakpoint maps returned from dynamic style rules in __DEV__', () => {
    const dynamicSheet = defineStyles({
      // @ts-expect-error intentionally invalid reactive return to verify __DEV__ guard for JS callers
      withSafeArea: () => ({
        paddingTop: safeArea.top,
      }),
      // @ts-expect-error intentionally invalid reactive return to verify __DEV__ guard for JS callers
      withBreakpoint: () => ({
        padding: { sm: 8, md: 16 },
      }),
    })

    const compiled = dynamicSheet.__static
    expect(compiled).toBeDefined()
    const withSafeArea: unknown = Reflect.get(compiled ?? {}, 'withSafeArea')
    const withBreakpoint: unknown = Reflect.get(compiled ?? {}, 'withBreakpoint')
    expect(typeof withSafeArea).toBe('function')
    expect(typeof withBreakpoint).toBe('function')
    if (typeof withSafeArea === 'function') {
      expect(() => withSafeArea()).toThrow('cannot return a safeArea token')
    }
    if (typeof withBreakpoint === 'function') {
      expect(() => withBreakpoint()).toThrow('cannot return a breakpoint map')
    }
  })

  it('keeps hook order stable when switching between static and reactive stylesheets or theme-dependent deps', async () => {
    const { setTheme } = defineThemes({
      themes: {
        light: {
          colors: { bg: '#ffffff', surface: '#f4f4f5', text: '#1c1c1e', accent: '#007aff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
        dark: {
          colors: { bg: '#111113', surface: '#1c1c1e', text: '#f4f4f5', accent: '#0a84ff' },
          space: { sm: 8, md: 16, lg: 24 },
          radius: { md: 12, lg: 16 },
        },
      },
      breakpoints: { sm: 0, md: 600, lg: 1024 },
      adaptive: false,
      initialTheme: 'light',
    })

    const staticSheet = defineStyles({
      box: { backgroundColor: '#ff0000', padding: 8 },
    })
    const reactiveSheet = defineStyles((t) => ({
      box: {
        backgroundColor: t.colors.bg,
        paddingTop: safeArea.top.add(t.space.sm),
        flexDirection: { sm: 'column', md: 'row' },
      },
    }))
    // Theme-dependent deps: light has no safeArea/breakpoints, dark adds both.
    const themeVaryingDeps = defineStyles((t) => ({
      box:
        t.colors.bg === '#111113'
          ? {
              backgroundColor: t.colors.bg,
              paddingTop: safeArea.top,
              flexDirection: { sm: 'column', md: 'row' },
            }
          : {
              backgroundColor: t.colors.bg,
              paddingTop: 10,
              flexDirection: 'column',
            },
    }))

    const window = new FakeWindow({ width: 700, height: 800 })
    const controller = new FakeViewController()
    controller.setSafeAreaInsets({ top: 40, right: 0, bottom: 0, left: 0 })

    function SwitchingScreen({ useReactive }: { useReactive: boolean }) {
      const s = useStyles(useReactive ? reactiveSheet : staticSheet)
      return <View style={s.box} />
    }

    const host = mountApp({ window: window, controller: controller })
    host.render(<SwitchingScreen useReactive={false} />)
    expect(host.root.children[0]?.backgroundColor).toBe(0xff0000ff)

    host.render(<SwitchingScreen useReactive />)
    const view = host.root.children[0]
    expect(view?.backgroundColor).toBe(0xffffffff)
    expect(layoutPropsByNode.get(view?.layoutNodePtr ?? -1)?.flexDirection).toBe(2) // NLRow
    expect(layoutPropsByNode.get(view?.layoutNodePtr ?? -1)?.['padding:1']).toEqual({ value: 48, unit: 0 })

    host.render(<SwitchingScreen useReactive={false} />)
    expect(host.root.children[0]?.backgroundColor).toBe(0xff0000ff)

    function VaryingDepsScreen() {
      const s = useStyles(themeVaryingDeps)
      return <View style={s.box} />
    }

    host.render(<VaryingDepsScreen />)
    const varyingView = host.root.children[0]
    expect(layoutPropsByNode.get(varyingView?.layoutNodePtr ?? -1)?.['padding:1']).toEqual({ value: 10, unit: 0 })
    expect(layoutPropsByNode.get(varyingView?.layoutNodePtr ?? -1)?.flexDirection).toBe(0) // NLColumn

    setTheme('dark')
    await flushTasks()
    expect(layoutPropsByNode.get(varyingView?.layoutNodePtr ?? -1)?.['padding:1']).toEqual({ value: 40, unit: 0 })
    expect(layoutPropsByNode.get(varyingView?.layoutNodePtr ?? -1)?.flexDirection).toBe(2) // NLRow

    host.unmount()
  })

  it('does not hijack plain array style props on custom host views with bespoke style setters', async () => {
    const receivedStyles: unknown[] = []
    const { viewRegistry } = await import('../../nitro-ui-renderer/src/ViewRegistry')
    const customType = 'CustomArrayStyleView'
    // Register a custom host view directly with a non-built-in style setter accepting a custom array.
    Reflect.set(viewRegistry.factories, customType, () => new FakeView('custom'))
    Reflect.set(viewRegistry.propSetters, customType, {
      style(_view: unknown, propValue: unknown) {
        receivedStyles.push(propValue)
      },
    })

    try {
      const customArray = [{ layer: 'base' }, { layer: 'overlay' }]
      const host = mountApp()
      host.render(createElement(customType, { style: customArray }))
      expect(receivedStyles).toHaveLength(1)
      expect(receivedStyles[0]).toBe(customArray)
      host.unmount()
    } finally {
      Reflect.deleteProperty(viewRegistry.factories, customType)
      Reflect.deleteProperty(viewRegistry.propSetters, customType)
    }
  })

  it('surfaces compiled Text numberOfLines to createTextRendererHint on iOS', () => {
    platformOS = 'ios'
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map((arg) => String(arg)).join(' '))
    }

    try {
      const textStyles = defineStyles({
        singleLine: {
          numberOfLines: 1,
          fontSize: 16,
        },
        multiLine: {
          numberOfLines: 3,
          fontSize: 16,
        },
      })

      function HintScreen() {
        const s = useStyles(textStyles)
        return (
          <View>
            <Text style={s.singleLine}>One line from compiled style</Text>
            <Text style={s.multiLine}>Allowed to wrap up to three lines</Text>
          </View>
        )
      }

      const host = mountApp()
      host.render(<HintScreen />)
      host.unmount()

      expect(warnings).toHaveLength(1)
      expect(warnings[0]).toContain('sets numberOfLines={1} with the default iOS renderer')
      expect(warnings[0]).toContain('One line from compiled style')
    } finally {
      console.warn = originalWarn
    }
  })
})
