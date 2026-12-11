import { useMemo, useState } from 'react'
import {
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  View,
} from 'nitro-ui-renderer'
import { defineStyles, defineThemes, safeArea, useStyles } from 'nitro-ui-css'

const { ThemeProvider, useTheme, setTheme } = defineThemes({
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
  breakpoints: { sm: 0, md: 600, lg: 1024 },
  adaptive: true,
})

declare module 'nitro-ui-css' {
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
  },
  content: {
    flexGrow: 1,
    paddingTop: safeArea.top.add(t.space.md),
    paddingBottom: safeArea.bottom.add(t.space.lg),
    paddingLeft: safeArea.left.add(t.space.md),
    paddingRight: safeArea.right.add(t.space.md),
    gap: t.space.md,
  },
  row: {
    flexDirection: { sm: 'column', md: 'row' },
    gap: t.space.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space.sm,
  },
  card: {
    padding: t.space.md,
    borderRadius: t.radius.lg,
    gap: t.space.sm,
    variants: {
      intent: {
        surface: { backgroundColor: t.colors.surface },
        accent: { backgroundColor: t.colors.accent },
      },
      size: {
        sm: { padding: t.space.sm },
        lg: { padding: t.space.lg },
      },
    },
    compoundVariants: [
      { intent: 'accent', size: 'lg', style: { borderRadius: 20 } },
    ],
    defaultVariants: { intent: 'surface', size: 'lg' },
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: t.radius.md,
    variants: {
      active: {
        true: { backgroundColor: t.colors.accent },
        false: { backgroundColor: t.colors.surface },
      },
    },
    defaultVariants: { active: false },
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: t.colors.text,
  },
  subtitle: {
    fontSize: 15,
    color: t.colors.muted,
  },
  cardText: {
    fontSize: 16,
    fontWeight: 'medium',
    variants: {
      onAccent: {
        true: { color: t.colors.onAccent },
        false: { color: t.colors.text },
      },
    },
    defaultVariants: { onAccent: false },
  },
  track: {
    height: 10,
    borderRadius: 5,
    backgroundColor: t.colors.surface,
    overflow: 'hidden',
  },
  bar: (pct: number) => ({
    height: 10,
    width: `${pct}%`,
    borderRadius: 5,
    backgroundColor: t.colors.accent,
  }),
}))

function ActionPill({ label, active, onTap }: { label: string; active: boolean; onTap: () => void }) {
  const s = useStyles(styles)
  const tap = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = onTap
    return recognizer
  }, [onTap])

  return (
    <View style={s.pill({ active: active })} gestureRecognizers={[tap]}>
      <Text style={s.cardText({ onAccent: active })}>{label}</Text>
    </View>
  )
}

function ScopedPreviewCard() {
  const s = useStyles(styles)
  return (
    <View style={s.card({ intent: 'surface', size: 'sm' })}>
      <Text style={s.cardText()}>Pinned dark ThemeProvider subtree</Text>
      <Text style={s.subtitle}>Stays dark even when the global theme is light.</Text>
    </View>
  )
}

export function StylingScreen() {
  const s = useStyles(styles)
  const theme = useTheme()
  const [mode, setMode] = useState<'system' | 'light' | 'dark'>('system')
  const [intent, setIntent] = useState<'surface' | 'accent'>('accent')
  const [progress, setProgress] = useState(65)

  const selectTheme = (next: 'system' | 'light' | 'dark') => {
    setMode(next)
    setTheme(next)
  }

  const advanceProgress = () => {
    let next: number
    if (progress >= 100) {
      next = 25
    } else {
      next = progress + 25
    }
    setProgress(next)
  }

  return (
    <ScrollView style={s.screen}>
      <ScrollViewContent style={s.content}>
        <Text style={s.title}>nitro-ui-css</Text>
        <Text style={s.subtitle}>{`Active bg token: ${theme.colors.bg}`}</Text>

        <View style={s.buttonRow}>
          <ActionPill label="System" active={mode === 'system'} onTap={() => selectTheme('system')} />
          <ActionPill label="Light" active={mode === 'light'} onTap={() => selectTheme('light')} />
          <ActionPill label="Dark" active={mode === 'dark'} onTap={() => selectTheme('dark')} />
        </View>

        <View style={s.row}>
          <View style={s.card({ intent: intent, size: 'lg' })}>
            <Text style={s.cardText({ onAccent: intent === 'accent' })}>
              Pure variants + compound radius
            </Text>
            <View style={s.buttonRow}>
              <ActionPill
                label="Toggle intent"
                active={intent === 'accent'}
                onTap={() => setIntent(intent === 'accent' ? 'surface' : 'accent')}
              />
              <ActionPill
                label={`Progress ${progress}%`}
                active={false}
                onTap={advanceProgress}
              />
            </View>
          </View>

          <ThemeProvider theme="dark">
            <ScopedPreviewCard />
          </ThemeProvider>
        </View>

        <View style={s.track}>
          <View style={[s.bar(progress), progress === 100 && s.card({ intent: 'accent', size: 'sm' })]} />
        </View>
      </ScrollViewContent>
    </ScrollView>
  )
}
