import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'rolldown'
import { inlinePlatform, type BundlePlatform } from '../src/inlinePlatform'
import { nitroStyles } from '../src/nitroStyles'

const scenario = resolve(import.meta.dir, '../../../scripts/performance/scenarios/styling.tsx')
const evidence = process.env.EVIDENCE_DIR ?? resolve(import.meta.dir, '../../../evidence')

async function compile(platform: BundlePlatform): Promise<string> {
  const result = await build({
    input: scenario,
    plugins: [inlinePlatform(platform), nitroStyles()],
    external: ['nitro-ui-harness', 'nitro-ui-core', 'nitro-ui-css', 'nitro-ui-css/runtime', 'nitro-ui-renderer', /^react/],
    transform: { jsx: { runtime: 'automatic' } },
    write: false,
  })
  const chunk = result.output[0]
  if (chunk === undefined) throw new Error('no output chunk')
  return chunk.code
}

function anyOf(code: string, needles: string[]): boolean {
  return needles.some((n) => code.includes(n))
}

for (const platform of ['ios', 'android'] as const) {
  test(`styling.tsx compiles with nitroStyles (${platform}) and staticStyles is pre-split`, async () => {
    expect(existsSync(scenario)).toBe(true)
    const code = await compile(platform)
    mkdirSync(evidence, { recursive: true })
    writeFileSync(resolve(evidence, `styling.${platform}.compiled.js`), code)

    const idx = code.search(/staticStyles\s*=/)
    console.log(`[${platform}] staticStyles index=${idx}, '__deps: 0' count=${code.split('__deps: 0').length - 1}`)
    expect(idx).toBeGreaterThanOrEqual(0)
    // Take the staticStyles declaration up to the next top-level const.
    const rest = code.slice(idx)
    const nextDecl = rest.slice(1).search(/\n(const|let|var|function) /)
    const decl = nextDecl < 0 ? rest : rest.slice(0, nextDecl + 1)
    console.log(`[${platform}] staticStyles decl head:\n${decl.slice(0, 400)}`)
    expect(decl).toContain('__deps: 0')
    expect(decl).toContain('__static: Object.freeze(')
    expect(decl).not.toContain('defineStyles(')
    // #f4f4f5 surface, #007aff accent packed as integers
    expect(anyOf(decl, ['0xf4f4f5ff', '4109694463'])).toBe(true)
    expect(anyOf(decl, ['0x007affff', '8060927'])).toBe(true)
    expect(decl).not.toContain('backgroundColor')
    expect(decl).not.toContain('borderRadius')
    // themed `styles` sheet still compiles (aliases lowered)
    const themedIdx = code.search(/\bstyles\s*=/)
    expect(themedIdx).toBeGreaterThanOrEqual(0)
  })
}
