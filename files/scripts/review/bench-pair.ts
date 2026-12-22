import { mkdtemp, writeFile, appendFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'bun'
import { bundle } from '../../packages/bundler/src/bundle'
import { compilerFlags } from '../../packages/bundler/src/release'
import area from './color-cases'

const root = resolve(import.meta.dir, '../..')
const shermes = resolve(process.argv[2] ?? '.hermes-host/bin/shermes')
const rounds = Number(process.argv[3] ?? '20')
const log = join(process.env.EVIDENCE_DIR ?? tmpdir(), 'bench-pair-samples.jsonl')
const revs = ['base', 'head']

async function run(command: string[], cwd: string) {
  const child = spawn(command, { cwd, stdout: 'pipe', stderr: 'pipe' })
  const out = await new Response(child.stdout).text()
  const err = await new Response(child.stderr).text()
  const status = await child.exited
  if (status !== 0) throw new Error(`${command[0]} exited ${status}: ${err.slice(0, 2000)}`)
  const usage = child.resourceUsage()
  if (usage === undefined) throw new Error('no usage')
  return { out, cpu: Number(usage.cpuTime.user) / 1000 }
}

type Bin = { rev: string; binary: string; samples: number[] }
const dir = await mkdtemp(join(tmpdir(), 'bench-pair-'))
const cases: { name: string; calls: number; bins: Bin[] }[] = []
for (const [i, c] of area.cases.entries()) {
  const bins: Bin[] = []
  for (const rev of revs) {
    const id = `${rev}-${i}`
    const entry = join(dir, `${id}.entry.js`)
    const bundled = join(dir, `${id}.js`)
    const binary = join(dir, id)
    await writeFile(entry, [
      `import * as subject from ${JSON.stringify(join(root, '.review-revs', rev, area.module))}`,
      `import area from ${JSON.stringify(join(import.meta.dir, 'color-cases.ts'))}`,
      `import { runCase } from ${JSON.stringify(join(root, 'scripts/performance/js/case.ts'))}`,
      `print(JSON.stringify(runCase(area, ${JSON.stringify(c.name)}, subject)))`,
      '',
    ].join('\n'))
    await bundle(entry, bundled, { mode: 'production' })
    await run([shermes, ...compilerFlags, '-w', '-o', binary, bundled], dir)
    const warm = await run([binary], dir)
    if (JSON.parse(warm.out) !== c.calls) throw new Error('incomplete warmup ' + id)
    bins.push({ rev, binary, samples: [] })
  }
  cases.push({ name: c.name, calls: c.calls, bins })
}
for (let r = 0; r < rounds; r++) {
  for (const c of cases) {
    const order = r % 2 === 0 ? c.bins : c.bins.toReversed()
    for (const b of order) {
      const res = await run([b.binary], dir)
      if (JSON.parse(res.out) !== c.calls) throw new Error('incomplete ' + c.name)
      b.samples.push(res.cpu)
    }
  }
}
const median = (s: number[]) => { const t = s.toSorted((a, b) => a - b); const m = Math.floor(t.length / 2); return t.length % 2 ? t[m]! : (t[m - 1]! + t[m]!) / 2 }
const lines: string[] = [`ENV same-machine paired; rounds=${rounds} warmup=1 per binary; metric=median user CPU per call (us) incl. startup share; alternating order`]
for (const c of cases) {
  const [b, h] = c.bins as [Bin, Bin]
  const bm = median(b.samples), hm = median(h.samples)
  const ratios = b.samples.map((v, k) => h.samples[k]! / v)
  const rs = ratios.toSorted((x, y) => x - y)
  lines.push(`RESULT ${c.name} calls=${c.calls} base=${(bm * 1000 / c.calls).toFixed(3)}us head=${(hm * 1000 / c.calls).toFixed(3)}us change=${((hm / bm - 1) * 100).toFixed(1)}% pairedRatioMedian=${median(ratios).toFixed(3)} ratioMin=${rs[0]!.toFixed(3)} ratioMax=${rs[rs.length - 1]!.toFixed(3)}`)
}
await appendFile(log, JSON.stringify(cases.map((c) => ({ name: c.name, bins: c.bins.map((b) => ({ rev: b.rev, samples: b.samples })) }))) + '\n')
console.log(lines.join('\n'))
