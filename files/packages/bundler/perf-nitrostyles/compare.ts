import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { join } from 'node:path'
import { build, type Plugin, type RolldownPluginOption } from 'rolldown'
import { buildOptions } from '../src/buildOptions'

const here = import.meta.dir
const fixture = join(here, 'fixture.ts')
const headCss = join(here, '../../nitro-ui-css/src')
const baseCss = join(here, 'base-css/src')
const outDir = join(here, 'out')
mkdirSync(outDir, { recursive: true })

const baseStyles = readFileSync(join(baseCss, 'styles.ts'), 'utf8')
const headStyles = readFileSync(join(headCss, 'styles.ts'), 'utf8')
if (baseStyles.includes('PRECOMPILED_DYNAMIC') || !headStyles.includes('PRECOMPILED_DYNAMIC')) {
  throw new Error('base/head nitro-ui-css styles.ts not prepared as expected')
}

function stubs(cssDir: string): Plugin {
  const map = new Map<string, string>([
    ['react', join(here, 'stubs/react.ts')],
    ['react/jsx-runtime', join(here, 'stubs/jsx-runtime.ts')],
    ['nitro-ui-renderer', join(here, 'stubs/renderer.ts')],
    ['nitro-ui-css', join(cssDir, 'index.ts')],
    ['nitro-ui-css/runtime', join(cssDir, 'compilerRuntime.ts')],
  ])
  return { name: 'perf-stubs', resolveId(id) { return map.get(id) ?? null } }
}

function isNitroStyles(p: unknown): boolean {
  return typeof p === 'object' && p !== null && 'name' in p && (p as { name: unknown }).name === 'nitro-styles'
}

type Variant = 'base' | 'head'

async function bundleVariant(variant: Variant) {
  const opts = buildOptions(fixture, { mode: 'production', platform: 'ios', reactCompiler: false })
  const list = (Array.isArray(opts.plugins) ? opts.plugins : [opts.plugins]) as RolldownPluginOption[]
  const plugins = variant === 'base' ? list.filter((p) => !isNitroStyles(p)) : list
  const nitroStylesActive = plugins.some(isNitroStyles)
  const t0 = performance.now()
  const result = await build({
    ...opts,
    plugins: [stubs(variant === 'base' ? baseCss : headCss), ...plugins],
    write: false,
    output: { format: 'esm' },
  })
  const buildMs = performance.now() - t0
  const chunk = result.output[0]
  if (chunk === undefined || chunk.type !== 'chunk') throw new Error('no chunk')
  const file = join(outDir, `${variant}.mjs`)
  writeFileSync(file, chunk.code)
  return {
    file: file,
    nitroStylesActive: nitroStylesActive,
    bytes: Buffer.byteLength(chunk.code),
    buildMs: buildMs,
    hasStaticDescriptor: chunk.code.includes('__static: {'),
    hasDynamicMarker: chunk.code.includes('nitro.dynamicStyle'),
  }
}

const bundles = { base: await bundleVariant('base'), head: await bundleVariant('head') }
for (const v of ['base', 'head'] as const) {
  const b = bundles[v]
  console.log(`[bundle] ${v}: nitroStylesPlugin=${b.nitroStylesActive} bytes=${b.bytes} build=${b.buildMs.toFixed(1)}ms emits__static=${b.hasStaticDescriptor} includesDynamicMarker=${b.hasDynamicMarker}`)
}

const ROUNDS = Number(process.env.ROUNDS ?? 5)
const all: Record<Variant, Record<string, number[]>> = { base: {}, head: {} }
const roundMedians: Record<Variant, Record<string, number[]>> = { base: {}, head: {} }
const snapshots: Record<Variant, string> = { base: '', head: '' }
let meta = { iter: 0, samplesPerWorkload: 0, warmup: 0 }

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 === 0 ? (s[m - 1]! + s[m]!) / 2 : s[m]!
}
function pct(xs: number[], p: number): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!
}

for (let r = 0; r < ROUNDS; r++) {
  const order: Variant[] = r % 2 === 0 ? ['base', 'head'] : ['head', 'base']
  for (const v of order) {
    const proc = Bun.spawnSync(['bun', join(here, 'run.ts'), bundles[v].file, v], { stdout: 'pipe', stderr: 'pipe', env: process.env })
    if (proc.exitCode !== 0) {
      console.error(proc.stderr.toString())
      throw new Error(`run failed for ${v}`)
    }
    const lines = proc.stdout.toString().trim().split('\n')
    const parsed = JSON.parse(lines[lines.length - 1]!)
    meta = { iter: parsed.iter, samplesPerWorkload: parsed.samplesPerWorkload, warmup: parsed.warmup }
    snapshots[v] = parsed.snapshot
    for (const [name, xs] of Object.entries(parsed.samples as Record<string, number[]>)) {
      ;(all[v][name] ??= []).push(...xs)
      ;(roundMedians[v][name] ??= []).push(median(xs))
    }
  }
}

console.log('')
console.log('workload              | base median ns/iter (p10..p90)   | head median ns/iter (p10..p90)   | head/base')
for (const name of Object.keys(all.base)) {
  const b = all.base[name]!
  const h = all.head[name]!
  const bm = median(b)
  const hm = median(h)
  console.log(`${name.padEnd(21)} | ${bm.toFixed(0).padStart(8)} (${pct(b, 0.1).toFixed(0)}..${pct(b, 0.9).toFixed(0)})`.padEnd(58) + ` | ${hm.toFixed(0).padStart(8)} (${pct(h, 0.1).toFixed(0)}..${pct(h, 0.9).toFixed(0)})`.padEnd(35) + ` | ${(hm / bm).toFixed(3)}x`)
  console.log(`  per-round medians base: ${roundMedians.base[name]!.map((x) => x.toFixed(0)).join(', ')} ns`)
  console.log(`  per-round medians head: ${roundMedians.head[name]!.map((x) => x.toFixed(0)).join(', ')} ns`)
}

console.log('')
console.log(`resolved style snapshot identical base vs head: ${snapshots.base === snapshots.head}`)
if (snapshots.base !== snapshots.head) {
  console.log(`base snapshot: ${snapshots.base}`)
  console.log(`head snapshot: ${snapshots.head}`)
}

let rolldownVersion = 'unknown'
try {
  rolldownVersion = JSON.parse(readFileSync(require.resolve('rolldown/package.json'), 'utf8')).version
} catch {}
const cpus = os.cpus()
console.log('')
console.log(`samples: ${ROUNDS} processes x ${meta.samplesPerWorkload} samples per variant per workload = ${ROUNDS * meta.samplesPerWorkload} samples; each sample = ${meta.iter} iterations after ${meta.warmup} warmup iterations`)
console.log(`build: buildOptions(mode=production, platform=ios, reactCompiler=false); base = same pipeline without nitro-styles plugin + nitro-ui-css styles.ts with this PR's hunks reverted`)
console.log(`scope: Bun/JavaScriptCore on desktop Linux with React + renderer native hooks stubbed; NOT Hermes on a mobile device`)
console.log(`env: bun ${Bun.version}, rolldown ${rolldownVersion}, ${process.platform}-${process.arch}, ${os.release()}, cpu ${cpus[0]?.model ?? 'unknown'} x${cpus.length}, mem ${(os.totalmem() / 2 ** 30).toFixed(1)} GiB`)
