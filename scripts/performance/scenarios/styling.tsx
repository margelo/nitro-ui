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

const LIGHT_SURFACE = 0xf4f4f5ff
const LIGHT_ACCENT = 0x007affff
const LIGHT_TEXT = 0x1c1c1eff
const LIGHT_ON_ACCENT = 0xffffffff

const DARK_SURFACE = 0x1c1c1eff
const DARK_ACCENT = 0x0a84ffff
const DARK_TEXT = 0xf4f4f5ff
const DARK_ON_ACCENT = 0xffffffff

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
    }
  })
}

function expectedCardRadius(card: CardSpec): number {
  if (card.intent === 'accent' && card.size === 'lg') return 20
  return 12
}

function CompiledMountTree({ cards }: { cards: readonly CardSpec[] }) {
  const s = useStyles(styles)
  const size = useWindowSize()
  const breakpoint = useBreakpoint(BREAKPOINTS)
  return (
    <View style={s.screen}>
      <Text style={s.title()}>{`${Math.round(size.width)}x${Math.round(size.height)} (${breakpoint})`}</Text>
      <View style={s.row}>
        {cards.map((card) => (
          <View
            key={card.key}
            ref={card.cardRef}
            style={s.card({ intent: card.intent, size: card.size })}
          >
            <Text ref={card.labelRef} style={s.title({ onAccent: card.intent === 'accent' })}>
              {card.title}
            </Text>
            <View style={[s.bar(card.progress), card.progress === 100 && s.card({ intent: card.intent, size: 'sm' })]} />
          </View>
        ))}
      </View>
    </View>
  )
}

function RawMountTree({ cards }: { cards: readonly CardSpec[] }) {
  const insets = useSafeAreaInsets()
  const size = useWindowSize()
  const breakpoint = useBreakpoint(BREAKPOINTS)
  const direction = breakpoint === 'sm' ? 'column' : 'row'
  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top + 8,
        paddingBottom: insets.bottom,
        gap: 8,
      }}
      style={{ background: 0xffffffff }}
    >
      <Text fontSize={15} fontWeight="medium" color={LIGHT_TEXT}>
        {`${Math.round(size.width)}x${Math.round(size.height)} (${breakpoint})`}
      </Text>
      <View layout={{ flexDirection: direction, gap: 8 }}>
        {cards.map((card) => {
          const isAccent = card.intent === 'accent'
          const padding = card.size === 'lg' ? 16 : 8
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

/**
 * Mounts 128 themed cards with either raw `layout`+`style` props or compiled `defineStyles` + `useStyles`
 * (including variants, compoundVariants, safeArea, breakpoints, and dynamic rules).
 */
export async function prepareCssMount(mode: 'raw' | 'compiled') {
  setTheme('light')
  const tree = await render(null)
  const cards = makeCards(128)
  let fixture: ReactElement
  if (mode === 'compiled') {
    fixture = <CompiledMountTree cards={cards} />
  } else {
    fixture = <RawMountTree cards={cards} />
  }

  return {
    async run() {
      await tree.rerender(fixture)
    },
    verify() {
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
      }
    },
  }
}

function PinnedDarkCard({
  cardRef,
  onRender,
}: {
  cardRef: RefObject<ViewRef | null>
  onRender: () => void
}) {
  onRender()
  const s = useStyles(styles)
  return (
    <View ref={cardRef} style={s.card({ intent: 'surface', size: 'sm' })}>
      <Text style={s.title()}>Pinned dark card</Text>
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
  let pinnedRenders = 0

  await render(
    <View layout={{ flex: 1 }}>
      <ThemeProvider theme="dark">
        <PinnedDarkCard cardRef={pinnedRef} onRender={() => { pinnedRenders += 1 }} />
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
  if (initialPinned === null) throw new Error('Missing initial pinned ThemeProvider card')
  expect(initialPinned.backgroundColor).toBe(DARK_SURFACE)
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
      expect(initialPinned.backgroundColor).toBe(DARK_SURFACE)
      expect(pinnedRenders).toBe(rendersAfterMount)
      setTheme('light')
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
 * the dataset across 16 frame-paced updates so visible cells rebind with updated variants and dynamic rules.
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
