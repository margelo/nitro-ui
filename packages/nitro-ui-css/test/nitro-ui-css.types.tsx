import { View, Text, Image, ScrollView, type StyleProps } from 'nitro-ui-renderer'
import { defineStyles, defineThemes, safeArea, useStyles } from '../src/index'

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
  breakpoints: { sm: 0, md: 600, lg: 1024 },
  adaptive: true,
})

declare module '../src/index' {
  interface NitroTheme extends ReturnType<typeof useTheme> {}
  interface NitroBreakpoints {
    sm: 0
    md: 600
    lg: 1024
  }
}

const styles = defineStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.bg,
    paddingTop: safeArea.top.add(t.space.md),
    paddingBottom: safeArea.bottom,
    flexDirection: { sm: 'column', md: 'row' },
    gap: t.space.md,
  },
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
        true: { opacity: 0.5 },
        false: { opacity: 1 },
      },
    },
    compoundVariants: [
      { intent: 'accent', size: 'lg', style: { borderRadius: 20 } },
    ],
    defaultVariants: { intent: 'surface', size: 'lg' },
  },
  shadowBox: {
    boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: '#00000022' }],
  },
  icon: {
    width: 24,
    height: 24,
    tintColor: t.colors.accent,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: t.colors.text,
  },
  bar: (pct: number) => ({
    width: `${pct}%`,
  }),
}))

export function TypeCheckExample({ progress }: { progress: number }) {
  const s = useStyles(styles)
  const theme = useTheme()
  setTheme('dark')
  setTheme('light')
  setTheme('system')
  // @ts-expect-error unknown theme name
  setTheme('sepia')

  // Valid usages across View, Text, Image, ScrollView, arrays, raw styles, and explicit overrides:
  const rawStyle: StyleProps = { background: theme.colors.bg, cornerRadius: 8 }
  const ok = (
    <ThemeProvider theme="dark">
      <ScrollView style={s.screen}>
        <View style={s.card({ intent: 'accent', size: 'sm', disabled: true })}>
          <View style={s.card()} />
          <View style={s.shadowBox} />
          <View style={[s.bar(progress), progress === 100 && s.card({ intent: 'surface' }), rawStyle]} />
          <Text style={s.title}>Hello</Text>
          <Text style={[s.card({ intent: 'surface' }), s.title, { opacity: 0.9 }]}>Composed</Text>
          <Image style={s.icon} />
        </View>
      </ScrollView>
    </ThemeProvider>
  )

  // Text-only styles are rejected on View:
  // @ts-expect-error typography styles cannot be passed to View
  const badTextOnView = <View style={s.title} />

  // Image-only styles are rejected on View:
  // @ts-expect-error image-only styles cannot be passed to View
  const badImageOnView = <View style={s.icon} />

  // Container-only styles (boxShadow) are rejected on Text:
  // @ts-expect-error boxShadow styles cannot be passed to Text
  const badShadowOnText = <Text style={s.shadowBox}>Nope</Text>

  // Invalid variant values are rejected:
  // @ts-expect-error unknown variant value
  const badVariant = s.card({ intent: 'unknown' })

  return [ok, badTextOnView, badImageOnView, badShadowOnText, badVariant]
}

// Functions in theme tokens are rejected (Rule 3):
defineThemes({
  themes: {
    light: {
      // @ts-expect-error theme tokens cannot contain functions
      fn: () => 123,
    },
  },
})

// Unknown breakpoint keys are rejected when NitroBreakpoints is augmented:
defineStyles({
  badBp: {
    // @ts-expect-error 'xl' is not in NitroBreakpoints
    flexDirection: { sm: 'column', xl: 'row' },
  },
})

// Dynamic style functions reject safeArea tokens and breakpoint maps:
defineStyles({
  // @ts-expect-error safeArea tokens are disallowed in dynamic rules
  badDynamicSafeArea: (offset: number) => ({
    paddingTop: safeArea.top.add(offset),
  }),
})

defineStyles({
  // @ts-expect-error breakpoint maps are disallowed in dynamic rules
  badDynamicBreakpoint: (wide: boolean) => ({
    flexDirection: { sm: 'column', md: wide ? 'row' : 'column' },
  }),
})
