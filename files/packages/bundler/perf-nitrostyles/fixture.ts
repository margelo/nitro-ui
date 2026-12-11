import { defineStyles, defineThemes, safeArea, useStyles } from 'nitro-ui-css'

// Theme config copied from apps/example/src/StylingScreen.tsx.
defineThemes({
  themes: {
    light: {
      colors: { bg: '#ffffff', surface: '#f4f4f5', text: '#1c1c1e', muted: '#636366', accent: '#007aff', onAccent: '#ffffff' },
      space: { sm: 8, md: 16, lg: 24 },
      radius: { md: 12, lg: 16 },
    },
    dark: {
      colors: { bg: '#111113', surface: '#1c1c1e', text: '#f4f4f5', muted: '#a1a1aa', accent: '#0a84ff', onAccent: '#ffffff' },
      space: { sm: 8, md: 16, lg: 24 },
      radius: { md: 12, lg: 16 },
    },
  },
  breakpoints: { sm: 0, md: 600, lg: 1024 },
  adaptive: true,
})

// Static stylesheet modeled on the PR's own nitroStyles test.
function makeStaticSheet() {
  return defineStyles({
    box: {
      flex: 1,
      padding: 16,
      backgroundColor: '#ff0000',
      borderRadius: 12,
      boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 8, color: 'rgba(0, 0, 0, 0.25)' }],
    },
    label: { fontSize: 20, fontWeight: 'bold', color: '#112233', lineHeight: 24 },
    gradient: { height: 120, background: { type: 'linear-gradient', colors: ['#ff0000', '#0000ff'] } },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderColor: 'hsl(210, 50%, 40%)', borderWidth: 1 },
    icon: { width: 24, height: 24, tintColor: '#00ff00' },
    bar: (pct: number) => ({ width: `${pct}%`, height: 8, backgroundColor: '#007aff', borderRadius: 4 }),
  })
}

// Theme stylesheet copied from apps/example/src/StylingScreen.tsx.
function makeThemeSheet() {
  return defineStyles((t) => ({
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
}

const STATIC_SHARED = makeStaticSheet()
const THEME_SHARED = makeThemeSheet()

// 1. Define a static sheet and resolve it (module-init / first-use cost).
export function staticInit(i: number): unknown {
  const s: any = useStyles(makeStaticSheet())
  if (s.box === undefined) return undefined
  return s.bar(i % 100)
}

// 2. Define a theme sheet and resolve it for the first time, touching variants and the dynamic rule.
export function themeFirstResolve(i: number): unknown {
  const s: any = useStyles(makeThemeSheet())
  s.card({ intent: 'accent', size: 'lg' })
  s.pill({ active: true })
  s.cardText({ onAccent: true })
  return s.bar(i % 100)
}

// 3. Steady-state render of an already-resolved theme sheet with a dynamic rule call.
export function themeSteady(i: number): unknown {
  const s: any = useStyles(THEME_SHARED)
  s.card({ intent: (i & 1) === 0 ? 'accent' : 'surface', size: 'lg' })
  return s.bar(i % 100)
}

// 4. Steady-state render of a static sheet with a dynamic rule call.
export function staticSteady(i: number): unknown {
  const s: any = useStyles(STATIC_SHARED)
  return s.bar(i % 100)
}

export function snapshot() {
  const st: any = useStyles(makeStaticSheet())
  const th: any = useStyles(makeThemeSheet())
  return {
    static: { box: st.box, label: st.label, gradient: st.gradient, row: st.row, icon: st.icon, bar: st.bar(50) },
    theme: {
      screen: th.screen,
      content: th.content,
      row: th.row,
      buttonRow: th.buttonRow,
      card: th.card({ intent: 'accent', size: 'lg' }),
      cardDefault: th.card(),
      pill: th.pill({ active: true }),
      title: th.title,
      subtitle: th.subtitle,
      cardText: th.cardText({ onAccent: true }),
      track: th.track,
      bar: th.bar(42),
    },
  }
}
