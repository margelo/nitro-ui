#!/usr/bin/env bun
// Independent re-run of the PR's ota-patch-benchmark workload with sanity checks and repetitions.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir, cpus } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { spawn } from 'bun'
import {
  applyBsdiffZstdPatch,
  bundleAppForStaticFramework,
  buildFullSurfaceFramework,
  compilerFlags,
  createBsdiffZstdPatch,
  sha256Hex,
} from '../packages/bundler/src/release'

const root = resolve(import.meta.dir, '..')
const exampleEntry = join(root, 'apps/example/src/index.tsx')
const SAMPLES = 5

async function compileHermes(jsCode: string, dir: string, name: string, baseBytecode?: string): Promise<Uint8Array> {
  const { hermescPath } = await import('../packages/nitro-hermes/src/index')
  const jsPath = join(dir, `${name}.js`)
  const hbcPath = join(dir, `${name}.hbc`)
  await writeFile(jsPath, jsCode)
  const baseFlags = baseBytecode === undefined ? [] : [`-base-bytecode=${baseBytecode}`]
  const proc = spawn([hermescPath, ...compilerFlags, '-emit-binary', ...baseFlags, '-out', hbcPath, jsPath], { cwd: dir })
  const status = await proc.exited
  if (status !== 0) throw new Error(`hermesc exited with status ${status}`)
  return readFile(hbcPath)
}

function pct(patch: number, full: number): string {
  return `${((1 - patch / full) * 100).toFixed(2)}%`
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? NaN
}

const workDir = await mkdtemp(join(tmpdir(), 'nitro-ota-verify-'))
try {
  const framework = await buildFullSurfaceFramework(exampleEntry, { mode: 'production', platform: 'ios' })
  const contract = { frameworkId: framework.frameworkId, specifiers: framework.specifiers }
  const baseApp = await bundleAppForStaticFramework(exampleEntry, { mode: 'production', platform: 'ios', onAssets: () => {} }, contract)
  const occurrences = baseApp.app.split('NitroUI').length - 1
  console.log(`App JS size: ${baseApp.app.length} chars; 'NitroUI' occurrences: ${occurrences}`)

  const r0 = await compileHermes(baseApp.app, workDir, 'r0')
  const r0Path = join(workDir, 'r0.hbc')
  const r1Js = baseApp.app.replace('NitroUI', 'NitroUI OTA')
  console.log(`R1 JS differs from R0 JS: ${r1Js !== baseApp.app}`)
  const r1NoBase = await compileHermes(r1Js, workDir, 'r1-nobase')
  const r1 = await compileHermes(r1Js, workDir, 'r1-base', r0Path)
  const featureCode = Array.from({ length: 40 }, (_, i) => `function __otaBenchFeature${i}(v){return "feature_${i}_"+(v+${i});}`).join('\n')
  const r2Js = `${featureCode}\n${r1Js}`
  const r2NoBase = await compileHermes(r2Js, workDir, 'r2-nobase')
  const r2 = await compileHermes(r2Js, workDir, 'r2-base', r0Path)

  console.log(`R0 sha ${sha256Hex(r0).slice(0, 12)} | R1 sha ${sha256Hex(r1).slice(0, 12)} | R2 sha ${sha256Hex(r2).slice(0, 12)}`)
  console.log(`R1 bytecode identical to R0: ${sha256Hex(r0) === sha256Hex(r1)}`)

  const r0Gz = gzipSync(r0, { level: 9 }).byteLength
  const r1Gz = gzipSync(r1, { level: 9 }).byteLength
  const r2Gz = gzipSync(r2, { level: 9 }).byteLength
  const r1NoBaseGz = gzipSync(r1NoBase, { level: 9 }).byteLength
  const r2NoBaseGz = gzipSync(r2NoBase, { level: 9 }).byteLength
  console.log(`Raw sizes: R0 ${r0.byteLength} B, R1 ${r1.byteLength} B, R2 ${r2.byteLength} B`)
  console.log(`gzip-9 full sizes (base behavior = ship full bundle): R0 ${r0Gz} B, R1 ${r1Gz} B, R2 ${r2Gz} B, R1(no base) ${r1NoBaseGz} B, R2(no base) ${r2NoBaseGz} B`)

  const cases: Array<[string, Uint8Array, Uint8Array, number]> = [
    ['R0->R1 (-base-bytecode)', r0, r1, r1Gz],
    ['R0->R1 (no base)', r0, r1NoBase, r1Gz],
    ['R0->R2 (-base-bytecode)', r0, r2, r2Gz],
    ['R0->R2 (no base)', r0, r2NoBase, r2Gz],
    ['R1->R2 sibling', r1, r2, r2Gz],
  ]
  // warm-up
  createBsdiffZstdPatch(r0, r1, 'zlib')
  for (const [label, from, to, full] of cases) {
    const sizes: number[] = []
    const times: number[] = []
    let verified = true
    for (let s = 0; s < SAMPLES; s++) {
      const t0 = performance.now()
      const patch = createBsdiffZstdPatch(from, to, 'zlib')
      times.push(performance.now() - t0)
      sizes.push(patch.byteLength)
      if (sha256Hex(applyBsdiffZstdPatch(from, patch)) !== sha256Hex(to)) verified = false
    }
    const size = median(sizes)
    console.log(`${label}: patch ${size} B (sizes ${sizes.join(',')}) vs full gzip-9 ${full} B -> ${pct(size, full)} smaller; patch gen median ${median(times).toFixed(1)} ms over n=${SAMPLES}; round-trip verified=${verified}`)
  }
} finally {
  await rm(workDir, { recursive: true, force: true })
}
console.log(`Environment: bun ${Bun.version}, ${process.platform}-${process.arch}, ${cpus()[0]?.model ?? 'unknown cpu'} x${cpus().length}`)
