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
const log = join(process.env.EVIDENCE_DIR ?? tmpdir(), 'bench-color.log')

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

const dir = await mkdtemp(join(tmpdir(), 'bench-color-'))
const binaries: { name: string; calls: number; binary: string; samples: number[] }[] = []
for (const [i, c] of area.cases.entries()) {
  const entry = join(dir, `c${i}.entry.js`)
  const bundled = join(dir, `c${i}.js`)
  const binary = join(dir, `c${i}`)
  await writeFile(entry, [
    `import * as subject from ${JSON.stringify(join(root, area.module))}`,
    `import area from ${JSON.stringify(join(import.meta.dir, 'color-cases.ts'))}`,
    `import { runCase } from ${JSON.stringify(join(root, 'scripts/performance/js/case.ts'))}`,
    `print(JSON.stringify(runCase(area, ${JSON.stringify(c.name)}, subject)))`,
    '',
  ].join('\n'))
  await bundle(entry, bundled, { mode: 'production' })
  await run([shermes, ...compilerFlags, '-w', '-o', binary, bundled], dir)
  const w = await run([binary], dir)
  if (JSON.parse(w.out) !== c.calls) throw new Error('incomplete ' + c.name)
  binaries.push({ name: c.name, calls: c.calls, binary, samples: [] })
}
for (let r = 0; r < rounds; r++) {
  const order = r % 2 === 0 ? binaries : binaries.toReversed()
  for (const b of order) {
    const res = await run([b.binary], dir)
    if (JSON.parse(res.out) !== b.calls) throw new Error('incomplete ' + b.name)
    b.samples.push(res.cpu)
  }
}
const median = (s: number[]) => { const t = s.toSorted((a, b) => a - b); const m = Math.floor(t.length / 2); return t.length % 2 ? t[m]! : (t[m - 1]! + t[m]!) / 2 }
const lines: string[] = [`ENV rounds=${rounds} warmup=1 metric=median user CPU per call (us), includes startup share; shermes=${shermes}`]
for (const b of binaries) {
  const med = median(b.samples)
  const min = Math.min(...b.samples), max = Math.max(...b.samples)
  lines.push(`RESULT ${b.name} calls=${b.calls} medianMs=${med.toFixed(1)} perCallUs=${(med * 1000 / b.calls).toFixed(3)} minMs=${min.toFixed(1)} maxMs=${max.toFixed(1)}`)
}
await appendFile(log, JSON.stringify(binaries.map((b) => ({ name: b.name, samples: b.samples }))) + '\n')
console.log(lines.join('\n'))
