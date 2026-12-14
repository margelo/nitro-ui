import { expect, test } from 'bun:test'
import { build, type Plugin } from 'rolldown'
import { buildOptions } from '../src/buildOptions'
import { inlinePlatform, type BundlePlatform } from '../src/inlinePlatform'
import { nitroStyles } from '../src/nitroStyles'

function virtualEntry(source: string, filename = '/virtual/entry.tsx'): Plugin {
  return {
    name: 'virtual-entry',
    resolveId(id) {
      if (id === filename) return filename
      return null
    },
    load(id) {
      if (id === filename) return source
      return null
    },
  }
}

async function compileSource(
  source: string,
  options: { platform?: BundlePlatform; filename?: string } = {},
): Promise<string> {
  const filename = options.filename ?? '/virtual/entry.tsx'
  const plugins: Plugin[] = [virtualEntry(source, filename)]
  if (options.platform !== undefined) {
    plugins.push(inlinePlatform(options.platform))
  }
  plugins.push(nitroStyles())

  const result = await build({
    input: filename,
    plugins: plugins,
    external: ['nitro-ui-core', 'nitro-ui-css', 'nitro-ui-css/runtime', 'nitro-ui-renderer', /^react/],
    write: false,
  })
  const chunk = result.output[0]
  if (chunk === undefined) throw new Error('Expected bundled output chunk.')
  return chunk.code
}

test('pre-splits purely static stylesheets, packs colors, lowers aliases, and drops defineStyles()', async () => {
  const code = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    export const styles = defineStyles({
      box: {
        flex: 1,
        padding: 16,
        backgroundColor: '#ff0000',
        borderRadius: 12,
        boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 8, color: 'rgba(0, 0, 0, 0.25)' }],
      },
      label: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#112233',
      },
      gradient: {
        background: { type: 'linear-gradient', colors: ['#ff0000', '#0000ff'] },
      },
      override: {
        background: '#111111',
        backgroundColor: '#222222',
      },
      bar: (pct: number) => ({
        width: \`\${pct}%\`,
        backgroundColor: '#007aff',
        borderRadius: 4,
      }),
      methodBar(pct: number) {
        return {
          height: pct,
          backgroundColor: '#34c759',
        }
      },
    })
  `)

  expect(code).not.toContain('defineStyles(')
  expect(code).toContain('__deps: 0')
  expect(code).toContain('__static: Object.freeze(')
  expect(code).toContain('COMPILED_STYLE')
  expect(code).toContain('Object.freeze({')
  expect(code).toContain('checkDynamic(pct, "height")')
  expect(code).not.toContain('checkDynamic(`${pct}%`')
  expect(code).toContain('background: 0xff0000ff') // #ff0000
  expect(code).toContain('cornerRadius: 12')
  expect(code).toContain('color: 64') // rgba(0, 0, 0, 0.25) -> 0x00000040
  expect(code).toContain('color: 287454207') // #112233
  expect(code).toContain('0xff0000ff, 65535') // gradient colors
  expect(code).toContain('background: 572662527') // #222222 wins over #111111
  expect(code).not.toContain('286331391') // #111111 overwritten
  expect(code).toContain('background: 8060927') // #007aff
  expect(code).toContain('background: 885479935') // #34c759
  expect(code).not.toContain('backgroundColor')
  expect(code).not.toContain('borderRadius')
})

test('lowers aliases/colors in themed rules, pre-splits static & dynamic rules, and stays sound for theme tokens', async () => {
  const themedWithDynamic = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    export const styles = defineStyles((t: { colors: { bg: string; text: string }; space: { responsive: { sm: number; md: number } } }) => ({
      divider: { height: 1, backgroundColor: '#e5e5ea' },
      screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.responsive },
      title: { fontSize: 18, color: t.colors.text },
      bar: (pct: number) => ({ width: \`\${pct}%\`, backgroundColor: t.colors.bg }),
    }))
  `)

  // Static rule inside a theme function is pre-split; dynamic rule is pre-split with checkDynamic + packColor.
  expect(themedWithDynamic).toContain('COMPILED_STYLE')
  expect(themedWithDynamic).toContain('packColor(checkDynamic(t.colors.bg, "backgroundColor"))')
  expect(themedWithDynamic).toContain('markDynamicRule')
  // Rules referencing `t.*` are NOT assumed non-reactive (e.g. `t.space.responsive` could be a breakpoint map),
  // so the stylesheet does not stamp `, 1` and lowers aliases in place.
  expect(themedWithDynamic).not.toContain('}), 1)')
  expect(themedWithDynamic).toContain('background: t.colors.bg')
  expect(themedWithDynamic).not.toContain('backgroundColor:')

  const fullDeps = await compileSource(`
    import { defineStyles, safeArea } from 'nitro-ui-css'
    export const styles = defineStyles((t: { colors: { surface: string; accent: string }; space: { md: number } }) => ({
      screen: {
        flex: 1,
        paddingTop: safeArea.top.add(t.space.md),
        flexDirection: { sm: 'column', md: 'row' },
        backgroundColor: { sm: '#ffffff', md: '#eeeeee' },
      },
      card: {
        borderRadius: 12,
        variants: {
          intent: {
            surface: { backgroundColor: t.colors.surface },
            accent: { backgroundColor: '#007aff' },
          },
        },
        compoundVariants: [
          { intent: 'accent', style: { borderRadius: 20 } },
        ],
      },
    }))
  `)

  // Variant rules with theme tokens lower aliases and pack color literals without importing unused runtime helpers.
  expect(fullDeps).not.toContain('nitro-ui-css/runtime')
  expect(fullDeps).toContain('sm: 0xffffffff')
  expect(fullDeps).toContain('md: 0xeeeeeeff')
  expect(fullDeps).toContain('cornerRadius: 12')
  expect(fullDeps).toContain('cornerRadius: 20')
  expect(fullDeps).toContain('background: t.colors.surface')
  expect(fullDeps).toContain('background: 8060927')
  expect(fullDeps).not.toContain('backgroundColor')
  expect(fullDeps).not.toContain('borderRadius')
})

test('fails the build when dynamic style functions use safeArea or breakpoint maps', async () => {
  await expect(
    compileSource(`
      import { defineStyles, safeArea } from 'nitro-ui-css'
      export const styles = defineStyles({
        dynamic: (extra: number) => ({
          paddingTop: safeArea.top.add(extra),
        }),
      })
    `),
  ).rejects.toThrow('Dynamic style rule property "paddingTop" cannot return a safeArea token.')

  await expect(
    compileSource(`
      import { defineStyles } from 'nitro-ui-css'
      export const styles = defineStyles({
        dynamic: (wide: boolean) => ({
          flexDirection: { sm: 'column', md: wide ? 'row' : 'column' },
        }),
      })
    `),
  ).rejects.toThrow('Dynamic style rule property "flexDirection" cannot return a breakpoint map.')

  await expect(
    compileSource(`
      import { defineStyles, safeArea } from 'nitro-ui-css'
      export const styles = defineStyles({
        dynamic: (extra: number) => {
          const top = safeArea.top.add(extra)
          return { paddingTop: top }
        },
      })
    `),
  ).rejects.toThrow('Dynamic style rules cannot return safeArea tokens.')
})

test('does not import nitro-ui-css/runtime for variant-only stylesheets', async () => {
  const code = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    export const styles = defineStyles({
      card: {
        borderRadius: 12,
        backgroundColor: '#ffffff',
        variants: {
          size: {
            sm: { padding: 8 },
            lg: { padding: 16 },
          },
        },
      },
    })
  `)

  expect(code).not.toContain('nitro-ui-css/runtime')
  expect(code).toContain('cornerRadius: 12')
  expect(code).toContain('background: 0xffffffff')
  expect(code).toContain('}, 0)')
})

test('stays conservative for opaque variables, spreads, and shorthand properties', async () => {
  const code = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    export function makeStyles(responsiveDir: unknown, backgroundColor: string) {
      return defineStyles({
        box: {
          flexDirection: responsiveDir,
          backgroundColor,
        },
      })
    }
  `)

  // Must NOT stamp precomputedDeps = 0 because responsiveDir is opaque at compile time.
  expect(code).not.toContain('__deps: 0')
  expect(code).not.toContain('}, 0)')
  // Shorthand backgroundColor lowers safely to background: backgroundColor.
  expect(code).toContain('background: backgroundColor')
})

test('respects scope shadowing and supports namespace imports', async () => {
  const shadowed = await compileSource(`
    import { defineStyles, safeArea } from 'nitro-ui-css'
    export function testLocal(defineStyles: (x: unknown) => unknown, safeArea: { top: number }) {
      return defineStyles({ box: { bogusProp: 1, paddingTop: safeArea.top } })
    }
  `)
  expect(shadowed).toContain('bogusProp: 1')
  expect(shadowed).not.toContain('COMPILED_STYLE')

  const namespaced = await compileSource(`
    import * as css from 'nitro-ui-css'
    export const styles = css.defineStyles({
      box: {
        paddingTop: css.safeArea.top.add(8),
        backgroundColor: '#ff0000',
      },
    })
  `)
  expect(namespaced).toContain('background: 0xff0000ff')
  expect(namespaced).toContain('}, 4)')
})

test('keeps statements without semicolons syntactically valid', async () => {
  const code = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    const marker = { ok: true }
    defineStyles({ box: { flex: 1 } })
    export { marker }
  `)
  // Replaced expression statement parses cleanly (with a separating `;`) and does not invoke `marker(...)`.
  expect(code).toContain('const marker = { ok: true }')
  expect(code).not.toContain('marker(')
})

test('fails the build on unsupported style properties, invalid static colors, and function theme tokens', async () => {
  await expect(
    compileSource(`
      import { defineStyles } from 'nitro-ui-css'
      export const styles = defineStyles({
        box: { display: 'grid' },
      })
    `),
  ).rejects.toThrow('Unsupported style property "display" in defineStyles().')

  await expect(
    compileSource(`
      import { defineStyles } from 'nitro-ui-css'
      export const styles = defineStyles({
        box: { backgroundColor: 'definitely-not-a-color' },
      })
    `),
  ).rejects.toThrow('Invalid color "definitely-not-a-color" for "backgroundColor" in defineStyles().')

  await expect(
    compileSource(`
      import { defineThemes } from 'nitro-ui-css'
      export const theme = defineThemes({
        themes: {
          light: {
            colors: {
              bg: () => '#ffffff',
            },
          },
        },
      })
    `),
  ).rejects.toThrow('Theme token "light.colors.bg" cannot be a function.')
})

test('packs Platform.select colors after inlinePlatform runs', async () => {
  const source = `
    import { Platform } from 'nitro-ui-core'
    import { defineStyles } from 'nitro-ui-css'
    export const styles = defineStyles({
      box: {
        backgroundColor: Platform.select({ ios: '#ff0000', android: '#0000ff' }),
      },
    })
  `

  const iosCode = await compileSource(source, { platform: 'ios' })
  expect(iosCode).toContain('background: 0xff0000ff')
  expect(iosCode).not.toContain('Platform.select')
  expect(iosCode).not.toContain('65535')

  const androidCode = await compileSource(source, { platform: 'android' })
  expect(androidCode).toContain('background: 65535')
  expect(androidCode).not.toContain('Platform.select')
  expect(androidCode).not.toContain('0xff0000ff')
})

test('bundles cleanly through buildOptions in production mode with React Compiler', async () => {
  const filename = '/virtual/component.tsx'
  const source = `
    import { View, Text } from 'nitro-ui-renderer'
    import { defineStyles, useStyles } from 'nitro-ui-css'

    const styles = defineStyles({
      card: { flex: 1, backgroundColor: '#112233', borderRadius: 12 },
      title: { fontSize: 18, color: '#ffffff' },
    })

    export function Card() {
      const s = useStyles(styles)
      return (
        <View style={s.card}>
          <Text style={s.title}>Compiled</Text>
        </View>
      )
    }
  `

  const options = buildOptions(filename, { mode: 'production', platform: 'ios' })
  const existingPlugins = Array.isArray(options.plugins) ? options.plugins : []
  const result = await build({
    ...options,
    plugins: [virtualEntry(source, filename), ...existingPlugins],
    external: ['nitro-ui-core', 'nitro-ui-css', 'nitro-ui-css/runtime', 'nitro-ui-renderer', /^react/],
    write: false,
  })
  const code = result.output[0]?.code ?? ''
  expect(code).not.toContain('defineStyles(')
  expect(code).toContain('__deps: 0')
  expect(code).toContain('background: 287454207')
  expect(code).toContain('cornerRadius: 12')
  expect(code).toContain('color: 0xffffffff')
})

test('packs static filter dropShadow colors and wraps dynamic gradients, shadows, and filters', async () => {
  const code = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    export const styles = defineStyles((t: { colors: { accent: string; shadow: string } }) => ({
      staticIcon: {
        tintColor: '#00ff00',
        filter: [{ dropShadow: { offsetX: 1, offsetY: 1, standardDeviation: 2, color: '#00000080' } }],
      },
      dynamicCard: {
        background: { type: 'linear-gradient', colors: ['#ff0000', t.colors.accent] },
        boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: t.colors.shadow }],
      },
      dynamicIcon: {
        filter: [{ dropShadow: { offsetX: 0, offsetY: 2, standardDeviation: 4, color: t.colors.shadow } }],
      },
    }))
  `)

  expect(code).toContain('tintColor: 0xff00ff')
  expect(code).toContain('color: 128')
  expect(code).toContain('packBackground(')
  expect(code).toContain('packBoxShadows(')
  expect(code).toContain('packFilters(')
  expect(code).toContain('0xff0000ff, t.colors.accent')
  expect(code).toContain('}), 1)')
})

test('handles shadowed theme parameter inside dynamic rules without misclassifying member access', async () => {
  const code = await compileSource(`
    import { defineStyles } from 'nitro-ui-css'
    export const styles = defineStyles((t: { colors: { bg: string } }) => ({
      card: { backgroundColor: t.colors.bg },
      bar: (t: { dir: unknown }) => ({ flexDirection: t.dir }),
    }))
  `)

  // Because inner `t` shadows the theme parameter, `t.dir` is opaque and must NOT stamp `, 1`.
  expect(code).not.toContain('}), 1)')
  expect(code).not.toContain('markDynamicRule')
})
