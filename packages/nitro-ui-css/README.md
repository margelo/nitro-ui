# nitro-ui-css

First-party styling, themes, breakpoints, safe areas, and pure variants for NitroUI.

## Themes and breakpoints

```ts
// src/theme.ts
import { defineThemes } from 'nitro-ui-css'

export const { ThemeProvider, useTheme, setTheme } = defineThemes({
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

declare module 'nitro-ui-css' {
  interface NitroTheme extends ReturnType<typeof useTheme> {}
  interface NitroBreakpoints { sm: 0; md: 600; lg: 1024 }
}
```

## Stylesheets, safe areas, variants, and dynamic rules

```tsx
import { View, Text } from 'nitro-ui-renderer'
import { defineStyles, useStyles, safeArea } from 'nitro-ui-css'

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
    },
    compoundVariants: [
      { intent: 'accent', size: 'lg', style: { borderRadius: 20 } },
    ],
    defaultVariants: { intent: 'surface', size: 'lg' },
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

export function Screen({ progress }: { progress: number }) {
  const s = useStyles(styles)
  return (
    <View style={s.screen}>
      <View style={s.card({ intent: 'accent', size: 'sm' })}>
        <Text style={s.title}>Hello</Text>
        <View style={[s.bar(progress), progress === 100 && s.card({ intent: 'surface' })]} />
      </View>
    </View>
  )
}
```
