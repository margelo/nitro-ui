import { createRef, type ReactElement, type RefObject } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import {
  List,
  ListDataSource,
  Text,
  View,
  useBreakpoint,
  useSafeAreaInsets,
  useWindowSize,
  type ListItem,
  type ListRenderers,
  type ViewDefinitionMap,
  type ViewRef,
} from 'nitro-ui-renderer'
import { defineStyles, defineThemes, safeArea, useStyles } from 'nitro-ui-css'

type TextRef = ViewDefinitionMap['Text']['view']

const LIGHT_BG = 0xffffffff
const LIGHT_SURFACE = 0xf4f4f5ff
const LIGHT_ACCENT = 0x007affff
const LIGHT_TEXT = 0x1c1c1eff
const LIGHT_ON_ACCENT = 0xffffffff

const DARK_SURFACE = 0x1c1c1eff
const DARK_ACCENT = 0x0a84ffff
const DARK_TEXT = 0xf4f4f5ff
const DARK_ON_ACCENT = 0xffffffff

const staticStyles = defineStyles({
  screen: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingTop: 8,
    gap: 8,
  },
  cardSurface: {
    padding: 8,
    borderRadius: 12,
    gap: 4,
    backgroundColor: '#f4f4f5',
  },
  cardAccent: {
    padding: 8,
    borderRadius: 12,
    gap: 4,
    backgroundColor: '#007aff',
  },
  cardAccentLarge: {
    padding: 16,
    borderRadius: 20,
    gap: 4,
    backgroundColor: '#007aff',
  },
  cardSurfaceLarge: {
    padding: 16,
    borderRadius: 12,
    gap: 4,
    backgroundColor: '#f4f4f5',
  },
  titleDark: {
    fontSize: 15,
    fontWeight: 'medium',
    color: '#1c1c1e',
  },
  titleLight: {
    fontSize: 15,
    fontWeight: 'medium',
    color: '#ffffff',
  },
  bar: (pct: number) => ({
    height: 6,
    width: `${pct}%`,
    borderRadius: 3,
    backgroundColor: '#007aff',
  }),
})

const BREAKPOINTS = { sm: 0, md: 600, lg: 1024 } as const

const { ThemeProvider, setTheme } = defineThemes({
  themes: {
    light: {
      colors: {
        bg: '#ffffff',
        surface: '#f4f4f5',
        text: '#1c1c1e',
        muted: '#636366',
        accent: '#007aff',
        onAccent: '#ffffff',
      },
      space: { sm: 8, md: 16, lg: 24 },
      radius: { md: 12, lg: 16 },
    },
    dark: {
      colors: {
        bg: '#111113',
        surface: '#1c1c1e',
        text: '#f4f4f5',
        muted: '#a1a1aa',
        accent: '#0a84ff',
        onAccent: '#ffffff',
      },
      space: { sm: 8, md: 16, lg: 24 },
      radius: { md: 12, lg: 16 },
    },
  },
  breakpoints: BREAKPOINTS,
  adaptive: false,
  initialTheme: 'light',
})

const styles = defineStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.bg,
    paddingTop: safeArea.top.add(t.space.sm),
    paddingBottom: safeArea.bottom,
    gap: t.space.sm,
  },
  row: {
    flexDirection: { sm: 'column', md: 'row' },
    gap: t.space.sm,
  },
  card: {
    padding: t.space.sm,
    borderRadius: t.radius.md,
    gap: 4,
    variants: {
      intent: {
        surface: { backgroundColor: t.colors.surface },
        accent: { backgroundColor: t.colors.accent },
      },
      size: {
        sm: { padding: t.space.sm },
        lg: { padding: t.space.md },
      },
    },
    compoundVariants: [
      { intent: 'accent', size: 'lg', style: { borderRadius: 20 } },
    ],
    defaultVariants: { intent: 'surface', size: 'sm' },
  },
  title: {
    fontSize: 15,
    fontWeight: 'medium',
    variants: {
      onAccent: {
        true: { color: t.colors.onAccent },
        false: { color: t.colors.text },
      },
    },
    defaultVariants: { onAccent: false },
  },
  bar: (pct: number) => ({
    height: 6,
    width: `${pct}%`,
    borderRadius: 3,
    backgroundColor: t.colors.accent,
  }),
}))

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

interface CardSpec {
  readonly key: string
  readonly title: string
  readonly intent: 'surface' | 'accent'
  readonly size: 'sm' | 'lg'
  readonly progress: number
  readonly cardRef: RefObject<ViewRef | null>
  readonly labelRef: RefObject<TextRef | null>
  readonly barRef: RefObject<ViewRef | null>
}

interface MountObservation {
  breakpoint: keyof typeof BREAKPOINTS | undefined
  safeAreaTop: number
  windowWidth: number
  windowHeight: number
}

function makeCards(count: number): CardSpec[] {
  return Array.from({ length: count }, (_, index) => {
    const intent = index % 2 === 0 ? 'surface' : 'accent'
    const size = index % 4 === 3 ? 'lg' : 'sm'
    return {
      key: `css-card-${index}`,
      title: `Card ${index}`,
      intent: intent,
      size: size,
      progress: 25 + (index % 4) * 25,
      cardRef: createRef<ViewRef>(),
      labelRef: createRef<TextRef>(),
      barRef: createRef<ViewRef>(),
    }
  })
}

function expectedCardRadius(card: CardSpec): number {
  if (card.intent === 'accent' && card.size === 'lg') return 20
  return 12
}

function expectedCardPadding(card: CardSpec): number {
  if (card.size === 'lg') return 16
  return 8
}

function EnvironmentProbe({ observation }: { observation: MountObservation }) {
  'use no memo'
  const size = useWindowSize()
  const breakpoint = useBreakpoint(BREAKPOINTS)
  const insets = useSafeAreaInsets()
  observation.breakpoint = breakpoint
  observation.safeAreaTop = insets.top
  observation.windowWidth = size.width
  observation.windowHeight = size.height
  return null
}

function CompiledMountTree({
  cards,
  screenRef,
  headerRef,
  rowRef,
}: {
  cards: readonly CardSpec[]
  screenRef: RefObject<ViewRef | null>
  headerRef: RefObject<TextRef | null>
  rowRef: RefObject<ViewRef | null>
}) {
  const s = useStyles(styles)
  const size = useWindowSize()
  const breakpoint = useBreakpoint(BREAKPOINTS)
  return (
    <View ref={screenRef} style={s.screen}>
      <Text ref={headerRef} style={s.title()}>{`${Math.round(size.width)}x${Math.round(size.height)} (${breakpoint})`}</Text>
      <View ref={rowRef} style={s.row}>
        {cards.map((card) => (
          <View
            key={card.key}
            ref={card.cardRef}
            style={s.card({ intent: card.intent, size: card.size })}
          >
            <Text ref={card.labelRef} style={s.title({ onAccent: card.intent === 'accent' })}>
              {card.title}
            </Text>
            <View
              ref={card.barRef}
              style={[s.bar(card.progress), card.progress === 100 && s.card({ intent: card.intent, size: 'sm' })]}
            />
          </View>
        ))}
      </View>
    </View>
  )
}

function RawMountTree({
  cards,
  screenRef,
  headerRef,
  rowRef,
}: {
  cards: readonly CardSpec[]
  screenRef: RefObject<ViewRef | null>
  headerRef: RefObject<TextRef | null>
  rowRef: RefObject<ViewRef | null>
}) {
  const insets = useSafeAreaInsets()
  const size = useWindowSize()
  const breakpoint = useBreakpoint(BREAKPOINTS)
  const direction = breakpoint === 'sm' ? 'column' : 'row'
  return (
    <View
      ref={screenRef}
      layout={{
        flex: 1,
        paddingTop: insets.top + 8,
        paddingBottom: insets.bottom,
        gap: 8,
      }}
      style={{ background: LIGHT_BG }}
    >
      <Text ref={headerRef} fontSize={15} fontWeight="medium" color={LIGHT_TEXT}>
        {`${Math.round(size.width)}x${Math.round(size.height)} (${breakpoint})`}
      </Text>
      <View ref={rowRef} layout={{ flexDirection: direction, gap: 8 }}>
        {cards.map((card) => {
          const isAccent = card.intent === 'accent'
          const padding = expectedCardPadding(card)
          let bg: number
          let textColor: number
          if (isAccent) {
            bg = LIGHT_ACCENT
            textColor = LIGHT_ON_ACCENT
          } else {
            bg = LIGHT_SURFACE
            textColor = LIGHT_TEXT
          }
          const radius = expectedCardRadius(card)
          let barBg: number
          if (card.progress === 100) {
            barBg = bg
          } else {
            barBg = LIGHT_ACCENT
          }
          return (
            <View
              key={card.key}
              ref={card.cardRef}
              layout={{ padding: padding, gap: 4 }}
              style={{ background: bg, cornerRadius: radius }}
            >
              <Text ref={card.labelRef} fontSize={15} fontWeight="medium" color={textColor}>
                {card.title}
              </Text>
              <View
                ref={card.barRef}
                layout={{
                  height: 6,
                  width: `${card.progress}%`,
                  padding: card.progress === 100 ? 8 : undefined,
                  gap: card.progress === 100 ? 4 : undefined,
                }}
                style={{
                  background: barBg,
                  cornerRadius: card.progress === 100 ? 12 : 3,
                }}
              />
            </View>
          )
        })}
      </View>
    </View>
  )
}

function StaticCompiledMountTree({
  cards,
  screenRef,
}: {
  cards: readonly CardSpec[]
  screenRef: RefObject<ViewRef | null>
}) {
  const s = useStyles(staticStyles)
  return (
    <View ref={screenRef} style={s.screen}>
      {cards.map((card) => {
        let cardStyle = s.cardSurface
        if (card.intent === 'accent' && card.size === 'lg') {
          cardStyle = s.cardAccentLarge
        } else if (card.intent === 'accent') {
          cardStyle = s.cardAccent
        } else if (card.size === 'lg') {
          cardStyle = s.cardSurfaceLarge
        }
        const titleStyle = card.intent === 'accent' ? s.titleLight : s.titleDark
        return (
          <View key={card.key} ref={card.cardRef} style={cardStyle}>
            <Text ref={card.labelRef} style={titleStyle}>
              {card.title}
            </Text>
            <View
              ref={card.barRef}
              style={[s.bar(card.progress), card.progress === 100 && s.cardSurface]}
            />
          </View>
        )
      })}
    </View>
  )
}

function expectClose(actual: number, expected: number, label: string): void {
  if (Math.abs(actual - expected) > 1.5) {
    throw new Error(`Expected ${label} to be near ${expected}, got ${actual}`)
  }
}

/**
 * Mounts 128 themed cards with either raw `layout`+`style` props or compiled `defineStyles` + `useStyles`
 * (including variants, compoundVariants, safeArea, breakpoints, and dynamic rules).
 */
export async function prepareCssMount(mode: 'raw' | 'compiled') {
  setTheme('light')
  const observation: MountObservation = {
    breakpoint: undefined,
    safeAreaTop: 0,
    windowWidth: 0,
    windowHeight: 0,
  }
  const tree = await render(<EnvironmentProbe observation={observation} />)
  await tree.rerender(null)
  const cards = makeCards(128)
  const screenRef = createRef<ViewRef>()
  const headerRef = createRef<TextRef>()
  const rowRef = createRef<ViewRef>()
  let fixture: ReactElement
  if (mode === 'compiled') {
    fixture = (
      <CompiledMountTree
        cards={cards}
        screenRef={screenRef}
        headerRef={headerRef}
        rowRef={rowRef}
      />
    )
  } else {
    fixture = (
      <RawMountTree
        cards={cards}
        screenRef={screenRef}
        headerRef={headerRef}
        rowRef={rowRef}
      />
    )
  }

  return {
    async run() {
      await tree.rerender(fixture)
    },
    verify() {
      const screen = screenRef.current
      if (screen === null || screen.parent === undefined) {
        throw new Error('Did not mount screen root view')
      }
      expect(screen.backgroundColor).toBe(LIGHT_BG)
      const screenFrame = screen.getFrame()
      if (screenFrame.width <= 0 || screenFrame.height <= 0) {
        throw new Error(`Expected positive screen frame, got ${screenFrame.width}x${screenFrame.height}`)
      }

      const header = headerRef.current
      if (header === null || header.parent === undefined) {
        throw new Error('Did not mount header text')
      }
      const expectedHeader = `${Math.round(observation.windowWidth)}x${Math.round(observation.windowHeight)} (${observation.breakpoint})`
      expect(header.text).toBe(expectedHeader)
      expect(header.fontSize).toBe(15)
      expect(header.color).toBe(LIGHT_TEXT)
      expectClose(header.getFrame().y, observation.safeAreaTop + 8, 'header.y (safeArea.top + 8)')

      const row = rowRef.current
      if (row === null || row.parent === undefined) {
        throw new Error('Did not mount responsive row container')
      }
      const firstCard = cards[0]?.cardRef.current
      const secondCard = cards[1]?.cardRef.current
      if (firstCard === null || firstCard === undefined || secondCard === null || secondCard === undefined) {
        throw new Error('Missing first two cards for breakpoint layout verification')
      }
      const firstFrame = firstCard.getFrame()
      const secondFrame = secondCard.getFrame()
      if (observation.breakpoint === 'sm') {
        if (!(secondFrame.y > firstFrame.y && Math.abs(secondFrame.x - firstFrame.x) <= 1.5)) {
          throw new Error(
            `Expected vertical column layout at breakpoint sm, got card0=(${firstFrame.x},${firstFrame.y}) card1=(${secondFrame.x},${secondFrame.y})`,
          )
        }
      } else {
        if (!(secondFrame.x > firstFrame.x && Math.abs(secondFrame.y - firstFrame.y) <= 1.5)) {
          throw new Error(
            `Expected horizontal row layout at breakpoint ${observation.breakpoint}, got card0=(${firstFrame.x},${firstFrame.y}) card1=(${secondFrame.x},${secondFrame.y})`,
          )
        }
      }

      for (const card of cards) {
        const view = card.cardRef.current
        if (view === null || view.parent === undefined) {
          throw new Error(`Did not mount ${card.key}`)
        }
        let expectedBg: number
        let expectedColor: number
        if (card.intent === 'accent') {
          expectedBg = LIGHT_ACCENT
          expectedColor = LIGHT_ON_ACCENT
        } else {
          expectedBg = LIGHT_SURFACE
          expectedColor = LIGHT_TEXT
        }
        expect(view.backgroundColor).toBe(expectedBg)
        expect(view.cornerRadius).toBe(expectedCardRadius(card))

        const label = card.labelRef.current
        if (label === null || label.parent === undefined) {
          throw new Error(`Did not mount label for ${card.key}`)
        }
        expect(label.text).toBe(card.title)
        expect(label.fontSize).toBe(15)
        expect(label.color).toBe(expectedColor)
        const expectedPadding = expectedCardPadding(card)
        const labelFrame = label.getFrame()
        expectClose(labelFrame.x, expectedPadding, `${card.key} label.x (padding)`)
        expectClose(labelFrame.y, expectedPadding, `${card.key} label.y (padding)`)

        const bar = card.barRef.current
        if (bar === null || bar.parent === undefined) {
          throw new Error(`Did not mount progress bar for ${card.key}`)
        }
        let expectedBarBg: number
        let expectedBarRadius: number
        if (card.progress === 100) {
          expectedBarBg = expectedBg
          expectedBarRadius = 12
        } else {
          expectedBarBg = LIGHT_ACCENT
          expectedBarRadius = 3
        }
        expect(bar.backgroundColor).toBe(expectedBarBg)
        expect(bar.cornerRadius).toBe(expectedBarRadius)
        const barFrame = bar.getFrame()
        if (barFrame.width <= 0) {
          throw new Error(`Expected positive bar width for ${card.key}, got ${barFrame.width}`)
        }
        if (card.progress === 100) {
          if (barFrame.height < 16) {
            throw new Error(`Expected padded 100% bar height >= 16 for ${card.key}, got ${barFrame.height}`)
          }
        } else {
          expectClose(barFrame.height, 6, `${card.key} bar.height`)
        }
      }
    },
  }
}

/**
 * Mounts 128 cards styled with a purely static `defineStyles({ ... })` stylesheet so the
 * Rolldown compiler's zero-runtime `({ __deps: 0, __static })` output path is directly measured.
 */
export async function prepareCssStaticMount() {
  const tree = await render(null)
  const cards = makeCards(128)
  const screenRef = createRef<ViewRef>()
  const fixture = <StaticCompiledMountTree cards={cards} screenRef={screenRef} />

  return {
    async run() {
      await tree.rerender(fixture)
    },
    verify() {
      const screen = screenRef.current
      if (screen === null || screen.parent === undefined) {
        throw new Error('Did not mount static screen root view')
      }
      expect(screen.backgroundColor).toBe(LIGHT_BG)
      expect(staticStyles.__deps).toBe(0)
      expect(staticStyles.__static).toBeDefined()

      for (const card of cards) {
        const view = card.cardRef.current
        const label = card.labelRef.current
        const bar = card.barRef.current
        if (view === null || label === null || bar === null) {
          throw new Error(`Did not mount static views for ${card.key}`)
        }
        let expectedBg: number
        let expectedColor: number
        if (card.intent === 'accent') {
          expectedBg = LIGHT_ACCENT
          expectedColor = LIGHT_ON_ACCENT
        } else {
          expectedBg = LIGHT_SURFACE
          expectedColor = LIGHT_TEXT
        }
        expect(view.backgroundColor).toBe(expectedBg)
        expect(view.cornerRadius).toBe(expectedCardRadius(card))
        expect(label.text).toBe(card.title)
        expect(label.fontSize).toBe(15)
        expect(label.color).toBe(expectedColor)
        const expectedPadding = expectedCardPadding(card)
        const labelFrame = label.getFrame()
        expectClose(labelFrame.x, expectedPadding, `${card.key} static label.x`)
        expectClose(labelFrame.y, expectedPadding, `${card.key} static label.y`)

        let expectedBarBg: number
        let expectedBarRadius: number
        if (card.progress === 100) {
          expectedBarBg = LIGHT_SURFACE
          expectedBarRadius = 12
        } else {
          expectedBarBg = LIGHT_ACCENT
          expectedBarRadius = 3
        }
        expect(bar.backgroundColor).toBe(expectedBarBg)
        expect(bar.cornerRadius).toBe(expectedBarRadius)
        if (bar.getFrame().width <= 0) {
          throw new Error(`Expected positive static bar width for ${card.key}`)
        }
      }
    },
  }
}

function PinnedDarkCard({
  cardRef,
  labelRef,
  onRender,
}: {
  cardRef: RefObject<ViewRef | null>
  labelRef: RefObject<TextRef | null>
  onRender: () => void
}) {
  onRender()
  const s = useStyles(styles)
  return (
    <View ref={cardRef} style={s.card({ intent: 'surface', size: 'sm' })}>
      <Text ref={labelRef} style={s.title()}>Pinned dark card</Text>
    </View>
  )
}

function ThemedCardList({ cards }: { cards: readonly CardSpec[] }) {
  const s = useStyles(styles)
  return (
    <View style={s.screen}>
      {cards.map((card) => (
        <View
          key={card.key}
          ref={card.cardRef}
          style={s.card({ intent: card.intent, size: card.size })}
        >
          <Text ref={card.labelRef} style={s.title({ onAccent: card.intent === 'accent' })}>
            {card.title}
          </Text>
        </View>
      ))}
    </View>
  )
}

/**
 * Toggles global `setTheme('dark' | 'light')` 15 times across 64 themed cards and a pinned
 * `<ThemeProvider theme="dark">` subtree, verifying retained native views and final dark colors.
 */
export async function prepareCssThemeSwitch() {
  setTheme('light')
  const cards = makeCards(64)
  const pinnedRef = createRef<ViewRef>()
  const pinnedLabelRef = createRef<TextRef>()
  let pinnedRenders = 0

  await render(
    <View layout={{ flex: 1 }}>
      <ThemeProvider theme="dark">
        <PinnedDarkCard
          cardRef={pinnedRef}
          labelRef={pinnedLabelRef}
          onRender={() => { pinnedRenders += 1 }}
        />
      </ThemeProvider>
      <ThemedCardList cards={cards} />
    </View>,
  )

  const mounted = cards.map((card) => {
    const view = card.cardRef.current
    const label = card.labelRef.current
    if (view === null || label === null) {
      throw new Error(`Missing initial themed views for ${card.key}`)
    }
    let expectedLightBg: number
    if (card.intent === 'accent') {
      expectedLightBg = LIGHT_ACCENT
    } else {
      expectedLightBg = LIGHT_SURFACE
    }
    expect(view.backgroundColor).toBe(expectedLightBg)
    return { card: card, view: view, label: label }
  })
  const initialPinned = pinnedRef.current
  const initialPinnedLabel = pinnedLabelRef.current
  if (initialPinned === null || initialPinnedLabel === null) {
    throw new Error('Missing initial pinned ThemeProvider card')
  }
  expect(initialPinned.backgroundColor).toBe(DARK_SURFACE)
  expect(initialPinnedLabel.color).toBe(DARK_TEXT)
  const rendersAfterMount = pinnedRenders
  await nextFrame()

  return {
    async run() {
      for (let step = 0; step < 15; step++) {
        setTheme(step % 2 === 0 ? 'dark' : 'light')
        await nextFrame()
      }
    },
    verify() {
      for (const entry of mounted) {
        expect(entry.card.cardRef.current).toBe(entry.view)
        expect(entry.card.labelRef.current).toBe(entry.label)
        let expectedDarkBg: number
        let expectedDarkColor: number
        if (entry.card.intent === 'accent') {
          expectedDarkBg = DARK_ACCENT
          expectedDarkColor = DARK_ON_ACCENT
        } else {
          expectedDarkBg = DARK_SURFACE
          expectedDarkColor = DARK_TEXT
        }
        expect(entry.view.backgroundColor).toBe(expectedDarkBg)
        expect(entry.label.color).toBe(expectedDarkColor)
      }
      expect(pinnedRef.current).toBe(initialPinned)
      expect(pinnedLabelRef.current).toBe(initialPinnedLabel)
      expect(initialPinned.backgroundColor).toBe(DARK_SURFACE)
      expect(initialPinnedLabel.color).toBe(DARK_TEXT)
      expect(pinnedRenders).toBe(rendersAfterMount)
    },
  }
}

type StyledRowTypes = {
  row: {
    readonly title: string
    readonly intent: 'surface' | 'accent'
    readonly progress: number
  }
}

function makeStyledListRows(revision: number): ListItem<StyledRowTypes>[] {
  return Array.from({ length: 256 }, (_, index) => {
    const intent = (index + revision) % 2 === 0 ? 'surface' : 'accent'
    return {
      type: 'row',
      key: String(index),
      height: 56,
      data: {
        title: `Styled row ${index} (r${revision})`,
        intent: intent,
        progress: 25 + ((index + revision) % 4) * 25,
      },
    }
  })
}

function StyledListCell({
  title,
  intent,
  progress,
  cardRef,
  labelRef,
}: {
  title: string
  intent: 'surface' | 'accent'
  progress: number
  cardRef?: RefObject<ViewRef | null>
  labelRef?: RefObject<TextRef | null>
}) {
  const s = useStyles(styles)
  return (
    <View ref={cardRef} style={s.card({ intent: intent, size: 'sm' })}>
      <Text ref={labelRef} style={s.title({ onAccent: intent === 'accent' })}>
        {title}
      </Text>
      <View style={s.bar(progress)} />
    </View>
  )
}

/**
 * Renders a 256-row native `List` styled with compiled `defineStyles` + `useStyles` and replaces
 * the dataset across 15 frame-paced updates so visible cells rebind with updated variants and dynamic rules.
 */
export async function prepareCssListUpdate() {
  setTheme('light')
  const firstCard = createRef<ViewRef>()
  const firstLabel = createRef<TextRef>()
  const renderers: ListRenderers<StyledRowTypes> = {
    row: ({ item, index }) => (
      <StyledListCell
        title={item.data.title}
        intent={item.data.intent}
        progress={item.data.progress}
        cardRef={index === 0 ? firstCard : undefined}
        labelRef={index === 0 ? firstLabel : undefined}
      />
    ),
  }
  const source = new ListDataSource<StyledRowTypes>({
    isContentEqualByType: {
      row: (prev, next) =>
        prev.data.title === next.data.title &&
        prev.data.intent === next.data.intent &&
        prev.data.progress === next.data.progress,
    },
  })
  const batches = Array.from({ length: 16 }, (_, revision) => makeStyledListRows(revision))
  const initialBatch = batches[0]
  if (initialBatch === undefined) throw new Error('Missing initial styled list batch')
  source.replaceData(initialBatch)

  await render(<List dataSource={source} renderers={renderers} />)
  await waitFor(() => {
    const view = firstCard.current
    const label = firstLabel.current
    if (view === null || label === null || label.parent === undefined) {
      throw new Error('Did not mount the first styled list row')
    }
    expect(label.text).toBe('Styled row 0 (r0)')
    expect(view.backgroundColor).toBe(LIGHT_SURFACE)
  })
  await nextFrame()

  return {
    async run() {
      for (const batch of batches.slice(1)) {
        source.replaceData(batch)
        await nextFrame()
      }
    },
    async verify() {
      await waitFor(() => {
        const view = firstCard.current
        const label = firstLabel.current
        if (view === null || label === null || label.parent === undefined) {
          throw new Error('Did not mount the updated styled list row')
        }
        // Final revision is 15 (odd): row 0 switches from 'surface' to 'accent' with title '(r15)'.
        expect(label.text).toBe('Styled row 0 (r15)')
        expect(view.backgroundColor).toBe(LIGHT_ACCENT)
        expect(view.cornerRadius).toBe(12)
      })
    },
  }
}
